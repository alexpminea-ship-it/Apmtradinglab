import React, { useMemo, useState } from 'react';
import { ArrowRight, Calculator, CandlestickChart } from 'lucide-react';
import { analyzeCandlestick } from '../utils/academyLabMath';
import type { AppLanguage } from '../types/trading';

interface HomeMiniCandlePreviewProps {
  onOpenLabs: () => void;
  onOpenCalculator?: () => void;
  lang?: AppLanguage;
}

const PRESETS = [
  { id: 'hammer', label: 'Hammer', o: 68, h: 82, l: 16, c: 78 },
  { id: 'shooting', label: 'Shooting Star', o: 32, h: 88, l: 22, c: 24 },
  { id: 'doji', label: 'Doji', o: 52, h: 84, l: 18, c: 53 },
  { id: 'maru', label: 'Marubozu', o: 18, h: 86, l: 16, c: 84 },
] as const;

const RISK_PROFILES = [
  { id: 'conservative', label: '0.5%', riskPct: 0.5, stopPips: 25, rr: 2.5 },
  { id: 'standard', label: '1.0%', riskPct: 1.0, stopPips: 20, rr: 2.0 },
  { id: 'active', label: '1.5%', riskPct: 1.5, stopPips: 15, rr: 2.0 },
] as const;

export const HomeMiniCandlePreview: React.FC<HomeMiniCandlePreviewProps> = ({
  onOpenLabs,
  onOpenCalculator,
  lang = 'it',
}) => {
  const [mode, setMode] = useState<'candle' | 'risk'>('candle');
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]['id']>('hammer');
  const [riskId, setRiskId] = useState<(typeof RISK_PROFILES)[number]['id']>('standard');
  const [demoBalance, setDemoBalance] = useState<number>(5000);

  const active = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
  const activeRisk = RISK_PROFILES.find((r) => r.id === riskId) ?? RISK_PROFILES[1];

  const candle = useMemo(
    () => analyzeCandlestick(active.o, active.h, active.l, active.c),
    [active.o, active.h, active.l, active.c]
  );

  const riskCalc = useMemo(() => {
    const riskEur = (demoBalance * activeRisk.riskPct) / 100;
    const pipValuePerStdLot = 9.2; // approx EUR/USD pip value in EUR
    const lots = Math.max(0.01, Math.round((riskEur / (activeRisk.stopPips * pipValuePerStdLot)) * 100) / 100);
    const potentialTargetEur = Math.round(riskEur * activeRisk.rr);
    return { riskEur: Math.round(riskEur), lots, potentialTargetEur };
  }, [demoBalance, activeRisk]);

  const mapY = (v: number) => 136 - (v / 100) * 110;
  const bodyTop = mapY(Math.max(candle.open, candle.close));
  const bodyBottom = mapY(Math.min(candle.open, candle.close));
  const bodyHeight = Math.max(4, bodyBottom - bodyTop);
  const fill =
    candle.direction === 'rialzista'
      ? '#10B981'
      : candle.direction === 'ribassista'
        ? '#F43F5E'
        : '#A3B4CD';

  return (
    <div className="min-w-0 max-w-full rounded-xl bg-[#080E1B] border border-white/[0.09] p-4 sm:p-5 space-y-3.5 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
          {lang === 'en' ? 'Interactive Lab Preview' : lang === 'es' ? 'Vista Interactiva' : 'Anteprima Laboratorio'}
        </span>

        <div
          role="tablist"
          aria-label="Seleziona anteprima interattiva"
          className="inline-flex items-center rounded-lg bg-[#111E33] p-0.5 border border-white/[0.08] shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'candle'}
            onClick={() => setMode('candle')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              mode === 'candle'
                ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                : 'text-[#A3B4CD] hover:text-white'
            }`}
          >
            <CandlestickChart className="h-3 w-3" aria-hidden="true" />
            <span>{lang === 'en' ? 'Candle' : 'Candela'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'risk'}
            onClick={() => setMode('risk')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              mode === 'risk'
                ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                : 'text-[#A3B4CD] hover:text-white'
            }`}
          >
            <Calculator className="h-3 w-3" aria-hidden="true" />
            <span>{lang === 'en' ? 'Risk 1%' : 'Rischio 1%'}</span>
          </button>
        </div>
      </div>

      {mode === 'candle' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPresetId(p.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                    presetId === p.id
                      ? 'bg-white/[0.12] text-[#59F6DB] font-semibold'
                      : 'text-[#A3B4CD] hover:text-white bg-white/[0.03]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#A3B4CD] shrink-0">
              {lang === 'en' ? 'Body' : 'Corpo'} {candle.bodyPct}%
            </span>
          </div>

          <div className="bg-[#060A14] rounded-lg border border-white/[0.06] px-3 py-2">
            <svg
              viewBox="0 0 260 152"
              className="w-full h-[142px]"
              role="img"
              aria-label={`Anteprima candela ${candle.patternName}`}
            >
              <line x1="20" y1={mapY(80)} x2="240" y2={mapY(80)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <line x1="20" y1={mapY(50)} x2="240" y2={mapY(50)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <line x1="20" y1={mapY(20)} x2="240" y2={mapY(20)} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
              <line x1="115" y1={mapY(candle.high)} x2="115" y2={mapY(candle.low)} stroke={fill} strokeWidth="2.5" />
              <rect x="96" y={bodyTop} width="38" height={bodyHeight} rx="3" fill={fill} />
              <text x="150" y={mapY(candle.high) + 4} fill="#F1F6FF" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                HIGH {candle.high}
              </text>
              <text x="150" y={mapY(candle.low) + 4} fill="#F1F6FF" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                LOW {candle.low}
              </text>
              {(() => {
                const rawO = mapY(candle.open) + 3;
                const rawC = mapY(candle.close) + 3;
                const minGap = 15;
                let yO = rawO;
                let yC = rawC;
                if (Math.abs(rawO - rawC) < minGap) {
                  if (rawO <= rawC) {
                    yO = Math.min(rawO, (rawO + rawC) / 2 - minGap / 2);
                    yC = yO + minGap;
                  } else {
                    yC = Math.min(rawC, (rawO + rawC) / 2 - minGap / 2);
                    yO = yC + minGap;
                  }
                }
                return (
                  <>
                    <text x="84" y={yO} textAnchor="end" fill="#59F6DB" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                      O {candle.open}
                    </text>
                    <text x="84" y={yC} textAnchor="end" fill={fill} fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                      C {candle.close}
                    </text>
                  </>
                );
              })()}
            </svg>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-white">{candle.patternName}</p>
            <p className="text-[11px] text-[#A3B4CD] leading-snug line-clamp-2">
              {candle.patternSummary}
            </p>
            <button
              type="button"
              onClick={onOpenLabs}
              className="pt-1 text-xs font-medium text-[#59F6DB] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>
                {lang === 'en'
                  ? 'Open full OHLC interactive lab'
                  : lang === 'es'
                    ? 'Abrir laboratorio OHLC completo'
                    : 'Apri laboratorio OHLC completo'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#A3B4CD]">
                {lang === 'en' ? 'Demo Study Capital' : 'Capitale Demo Studio'}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#F1F6FF]">
                {demoBalance.toLocaleString('it-IT')} €
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {[1000, 5000, 10000].map((bal) => (
                <button
                  key={bal}
                  type="button"
                  onClick={() => setDemoBalance(bal)}
                  className={`flex-1 py-1.5 rounded-md text-[11px] font-mono tabular-nums transition-colors ${
                    demoBalance === bal
                      ? 'bg-white/[0.12] text-[#59F6DB] font-semibold'
                      : 'bg-white/[0.03] text-[#A3B4CD] hover:text-white'
                  }`}
                >
                  {bal.toLocaleString('it-IT')} €
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#A3B4CD]">
                {lang === 'en' ? 'Risk / Trade' : 'Rischio / Trade'}
              </span>
              <div className="flex items-center gap-1">
                {RISK_PROFILES.map((rp) => (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => setRiskId(rp.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono tabular-nums transition-colors ${
                      riskId === rp.id
                        ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                        : 'bg-white/[0.04] text-[#A3B4CD] hover:text-white'
                    }`}
                  >
                    {rp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-[#060A14] border border-white/[0.06] p-3.5 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[10px] text-[#A3B4CD]">
                {lang === 'en' ? 'Max Loss' : 'Rischio Max'}
              </div>
              <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#FF8AA3]">
                -{riskCalc.riskEur} €
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#A3B4CD]">
                {lang === 'en' ? 'Lot Size' : 'Lotti EURUSD'}
              </div>
              <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#59F6DB]">
                {riskCalc.lots.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-[#A3B4CD]">
                Target 1:{activeRisk.rr}
              </div>
              <div className="mt-0.5 text-sm font-mono font-bold tabular-nums text-[#57EDC4]">
                +{riskCalc.potentialTargetEur} €
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] text-[#A3B4CD] leading-snug">
              {lang === 'en'
                ? `Example with ${activeRisk.stopPips} pips Stop Loss in demo simulation. Position sizing prevents over-leverage.`
                : `Esempio didattico con Stop Loss a ${activeRisk.stopPips} pip in ambiente demo. Il calcolo dei lotti protegge il capitale.`}
            </p>
            <button
              type="button"
              onClick={() => (onOpenCalculator ? onOpenCalculator() : onOpenLabs())}
              className="pt-1 text-xs font-medium text-[#59F6DB] hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <span>
                {lang === 'en'
                  ? 'Open full Risk & Lot Calculator'
                  : lang === 'es'
                    ? 'Abrir Calculadora de Riesgo completa'
                    : 'Apri Calcolatore Rischio & Lotti completo'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>
  );
};
