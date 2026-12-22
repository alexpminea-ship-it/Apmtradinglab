import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  RotateCcw,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ACADEMY_GLOSSARY,
  GLOSSARY_CATEGORIES,
  type GlossaryCategory,
} from '../data/academyGlossary';
import { VISUAL_QUIZ_SCENARIOS } from '../data/academyVisualQuiz';
import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import type { AcademyProgress } from '../utils/storage';
import type { AppLanguage, AppSection } from '../types/trading';
import { AcademyDiplomaCertificate } from './AcademyDiplomaCertificate';

/* ---------------- 1. SEARCHABLE GLOSSARY ---------------- */
export const AcademyGlossaryPanel: React.FC = () => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'Tutti' | GlossaryCategory>('Tutti');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACADEMY_GLOSSARY.filter((item) => {
      if (cat !== 'Tutti' && item.category !== cat) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.shortDef.toLowerCase().includes(q) ||
        item.example.toLowerCase().includes(q)
      );
    }).sort((a, b) => a.term.localeCompare(b.term, 'it'));
  }, [query, cat]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {GLOSSARY_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                cat === c
                  ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                  : 'text-[#A3B4CD] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca termine (es. pip, DXY, ATR)..."
            aria-label="Cerca nel glossario di trading"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0E1728] border border-white/[0.08] text-xs text-white placeholder:text-[#636872] focus:outline-none focus:border-[#59F6DB]/60"
          />
        </div>
      </div>

      <div className="desk-surface divide-y divide-white/[0.06] overflow-hidden">
        {filtered.map((item) => (
          <div key={item.id} className="p-4 sm:px-5 space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">{item.term}</h3>
              <span className="text-[11px] text-[#59F6DB]">{item.category}</span>
            </div>
            <p className="text-xs sm:text-[13px] text-[#C5CBD6] leading-relaxed">
              {item.shortDef}
            </p>
            <p className="text-xs text-[#A3B4CD]">
              <span className="text-[#F1F6FF] font-medium">Esempio:</span> {item.example}
            </p>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="p-8 text-center text-xs text-[#A3B4CD]">
            Nessun termine trovato per “{query}”.
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- 2. VISUAL CHART QUIZ ---------------- */
interface VisualChartQuizProps {
  bestPct?: number;
  onFinishScore: (pct: number) => void;
}

export const AcademyVisualQuizPanel: React.FC<VisualChartQuizProps> = ({
  bestPct,
  onFinishScore,
}) => {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const scenario = VISUAL_QUIZ_SCENARIOS[index];
  const mapY = (v: number) => 162 - (v / 100) * 132;

  const handleSelect = (optIdx: number) => {
    if (chosen !== null) return;
    setChosen(optIdx);
    if (optIdx === scenario.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 >= VISUAL_QUIZ_SCENARIOS.length) {
      const pct = Math.round((score / VISUAL_QUIZ_SCENARIOS.length) * 100);
      onFinishScore(pct);
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
      setChosen(null);
    }
  };

  const handleReset = () => {
    setIndex(0);
    setChosen(null);
    setScore(0);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((score / VISUAL_QUIZ_SCENARIOS.length) * 100);
    return (
      <div className="desk-surface p-6 max-w-2xl space-y-4">
        <div className="flex items-center gap-3">
          <Sparkles className="h-6 w-6 text-[#59F6DB]" aria-hidden="true" />
          <div>
            <h3 className="text-xl font-display font-semibold text-white">
              Allenamento Visivo Completato
            </h3>
            <p className="text-xs text-[#A3B4CD]">
              Risposte corrette: {score}/{VISUAL_QUIZ_SCENARIOS.length} ({pct}%)
              {bestPct !== undefined && ` · Record personale: ${Math.max(bestPct, pct)}%`}
            </p>
          </div>
        </div>
        <p className="text-sm text-[#C5CBD6]">
          {pct >= 75
            ? 'Ottimo occhio grafico! Sei pronto ad allenarti anche con il simulatore Bar Replay su candele storiche.'
            : 'Ripeti gli scenari per consolidare trend, candele di rifiuto e posizionamento dello Stop Loss.'}
        </p>
        <button
          type="button"
          onClick={handleReset}
          className="desk-btn-gold px-4 py-2 text-xs inline-flex items-center gap-2"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ripeti allenamento</span>
        </button>
      </div>
    );
  }

  const polyPoints = scenario.points
    .map((p, i) => {
      const x = 36 + (i / Math.max(1, scenario.points.length - 1)) * 448;
      return `${x.toFixed(1)},${mapY(p).toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 desk-surface p-5 space-y-4">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[#59F6DB] font-medium">
            {scenario.title} · {scenario.category}
          </span>
          <span className="font-mono tabular-nums text-[#A3B4CD]">
            {index + 1}/{VISUAL_QUIZ_SCENARIOS.length} · Punti {score}
          </span>
        </div>

        <div className="desk-sub p-3">
          <svg viewBox="0 0 520 184" className="w-full h-[196px]" role="img" aria-label={scenario.title}>
            {[25, 50, 75].map((tick) => (
              <line
                key={tick}
                x1="24"
                y1={mapY(tick)}
                x2="496"
                y2={mapY(tick)}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="3 4"
              />
            ))}

            {scenario.highlightLineY !== undefined && (
              <>
                <line
                  x1="24"
                  y1={mapY(scenario.highlightLineY)}
                  x2="496"
                  y2={mapY(scenario.highlightLineY)}
                  stroke="#59F6DB"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                {scenario.highlightLabel && (
                  <text
                    x="32"
                    y={mapY(scenario.highlightLineY) - 6}
                    fill="#59F6DB"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {scenario.highlightLabel}
                  </text>
                )}
              </>
            )}

            {scenario.candleMode ? (
              (() => {
                const { o, h, l, c } = scenario.candleMode;
                const fill = c >= o ? '#10B981' : '#F43F5E';
                const top = mapY(Math.max(o, c));
                const bot = mapY(Math.min(o, c));
                const rawO = mapY(o) + 4;
                const rawC = mapY(c) + 4;
                const minGap = 16;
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
                  <g>
                    <line x1="260" y1={mapY(h)} x2="260" y2={mapY(l)} stroke={fill} strokeWidth="3.5" />
                    <rect x="228" y={top} width="64" height={Math.max(5, bot - top)} rx="3" fill={fill} />
                    <text x="308" y={mapY(h) + 4} fill="#F1F6FF" fontSize="10" fontFamily="JetBrains Mono, monospace">HIGH {h}</text>
                    <text x="308" y={mapY(l) + 4} fill="#F1F6FF" fontSize="10" fontFamily="JetBrains Mono, monospace">LOW {l}</text>
                    <text x="212" y={yO} textAnchor="end" fill="#59F6DB" fontSize="10" fontFamily="JetBrains Mono, monospace">OPEN {o}</text>
                    <text x="212" y={yC} textAnchor="end" fill={fill} fontSize="10" fontFamily="JetBrains Mono, monospace">CLOSE {c}</text>
                  </g>
                );
              })()
            ) : (
              <>
                <polyline
                  fill="none"
                  stroke="#F4F5F7"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polyPoints}
                />
                {scenario.points.map((p, i) => {
                  const x = 36 + (i / Math.max(1, scenario.points.length - 1)) * 448;
                  return <circle key={i} cx={x} cy={mapY(p)} r="3.5" fill="#59F6DB" />;
                })}
              </>
            )}
          </svg>
        </div>

        <p className="text-sm text-white font-medium">{scenario.prompt}</p>
      </div>

      <div className="lg:col-span-5 desk-surface p-5 space-y-4 flex flex-col justify-between">
        <div className="space-y-2.5">
          {scenario.options.map((opt, oIdx) => {
            let cls =
              'bg-[#080E1B] border-white/[0.08] text-[#D4D7DE] hover:border-white/[0.2]';
            if (chosen !== null) {
              if (oIdx === scenario.correctIndex) {
                cls = 'bg-emerald-500/12 border-emerald-500/40 text-emerald-200';
              } else if (oIdx === chosen) {
                cls = 'bg-rose-500/12 border-rose-500/40 text-rose-200';
              }
            }
            return (
              <button
                key={oIdx}
                type="button"
                onClick={() => handleSelect(oIdx)}
                className={`w-full px-4 py-3 rounded-lg border text-left text-xs transition-colors flex items-start gap-2.5 ${cls}`}
              >
                {chosen !== null && oIdx === scenario.correctIndex && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                {chosen !== null && oIdx === chosen && oIdx !== scenario.correctIndex && (
                  <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {chosen !== null && (
          <div className="space-y-3 pt-3 border-t border-white/[0.06]">
            <p className="text-xs text-[#C5CBD6] leading-relaxed">
              <strong className={chosen === scenario.correctIndex ? 'text-emerald-400' : 'text-rose-400'}>
                {chosen === scenario.correctIndex ? 'Corretto · ' : 'Da rivedere · '}
              </strong>
              {scenario.explanation}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="desk-btn-gold w-full py-2.5 text-xs"
            >
              {index + 1 >= VISUAL_QUIZ_SCENARIOS.length
                ? 'Vedi risultato finale'
                : 'Prossimo scenario'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------------- 3. CERTIFICATE / SKILLS SUMMARY + MISSED REVIEW ---------------- */
interface CertificatePanelProps {
  progress: AcademyProgress;
  studentName?: string;
  userUid?: string | null;
  lang: AppLanguage;
  isOwner?: boolean;
  onNavigateToSection?: (section: AppSection) => void;
}

export const AcademyCertificatePanel: React.FC<CertificatePanelProps> = ({
  progress,
  studentName,
  userUid = null,
  lang,
  isOwner = false,
  onNavigateToSection,
}) => {
  const missedQuestions = useMemo(() => {
    const missedIds = new Set(progress.missedQuestionIds ?? []);
    if (missedIds.size === 0) return [];
    const list: Array<{ moduleTitle: string; question: string; correctText: string; explanation: string }> = [];
    for (const mod of ACADEMY_CURRICULUM) {
      for (const q of mod.quiz.questions) {
        if (missedIds.has(q.id)) {
          list.push({
            moduleTitle: mod.title,
            question: q.question,
            correctText: q.options[q.correctAnswerIndex],
            explanation: q.explanation,
          });
        }
      }
    }
    return list;
  }, [progress.missedQuestionIds]);

  return (
    <div className="space-y-6">
      {/* Official Signed Diploma + Upcoming Challenge Roadmap */}
      <AcademyDiplomaCertificate
        progress={progress}
        studentName={studentName}
        userUid={userUid}
        lang={lang}
        isOwner={isOwner}
        onNavigateToSection={onNavigateToSection}
      />

      {/* 10-Module Competency Breakdown */}
      <div className="desk-surface p-5 space-y-4 print:hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-display font-semibold text-white">
            Dettaglio completamento moduli (10/10 richiesti)
          </h3>
          <span className="text-xs text-[#A3B4CD]">
            Ogni modulo richiede lezioni completate e quiz superato
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {ACADEMY_CURRICULUM.map((m) => {
            const modDone = m.lessons.every((l) =>
              progress.completedLessonIds.includes(l.id)
            );
            const qPassed = Boolean(progress.quizScores[m.id]?.passed);
            return (
              <div key={m.id} className="desk-sub p-3 space-y-1">
                <p className="text-[11px] font-mono text-[#A3B4CD]">
                  M{String(m.order).padStart(2, '0')} · {m.level}
                </p>
                <p className="text-xs font-medium text-white line-clamp-2">
                  {m.title}
                </p>
                <p className={`text-[11px] ${modDone && qPassed ? 'text-emerald-400' : 'text-[#A3B4CD]'}`}>
                  {modDone && qPassed ? 'Completato' : qPassed ? 'Quiz OK' : modDone ? 'Lezioni OK' : 'In corso'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Missed Questions Review Queue */}
      <div className="desk-surface p-5 space-y-4 print:hidden">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-base font-display font-semibold text-white">
            Ripasso errori dai quiz ({missedQuestions.length})
          </h3>
          <span className="text-xs text-[#A3B4CD]">
            Le domande sbagliate appaiono automaticamente qui
          </span>
        </div>

        {missedQuestions.length === 0 ? (
          <p className="text-xs text-[#A3B4CD]">
            Nessun errore registrato al momento. Svolgi i quiz dei moduli per tenere traccia degli argomenti da ripassare.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {missedQuestions.map((item, idx) => (
              <div key={idx} className="py-3 space-y-1 text-xs">
                <p className="text-[#59F6DB] font-medium">{item.moduleTitle}</p>
                <p className="text-white font-medium">{item.question}</p>
                <p className="text-emerald-400">Risposta corretta: {item.correctText}</p>
                <p className="text-[#A3B4CD]">{item.explanation}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
