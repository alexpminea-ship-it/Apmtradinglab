import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  ArrowRight,
  BookA,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FlaskConical,
  GraduationCap,
  HelpCircle,
  ListChecks,
  Lock,
  Play,
  PlayCircle,
  RotateCcw,
  Search,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import {
  ACADEMY_CURRICULUM,
  type AcademyModuleData,
} from '../data/academyCurriculum';
import {
  tAcademyLessonTitle,
  tAcademyLevel,
  tAcademyLevelFilter,
  tAcademyModuleBadge,
  tAcademyModuleSummary,
  tAcademyModuleTitle,
} from '../data/academyCurriculumI18n';
import {
  loadAcademyProgress,
  saveAcademyProgress,
  type AcademyProgress,
} from '../utils/storage';
import {
  fetchAcademyProgressRemote,
  mergeAcademyProgress,
  persistAcademyProgressRemote,
  subscribeAcademyProgressRemote,
} from '../services/userWorkspacePrefsService';
import { subscribeDataSync, SYNC_KEYS } from '../utils/dataSyncBus';
import { PreTradeChecklist } from './PreTradeChecklist';
import { AcademyInteractiveLabs } from './AcademyInteractiveLabs';
import { awardMilestoneCredits } from '../services/referralService';
import {
  AcademyCertificatePanel,
  AcademyGlossaryPanel,
  AcademyVisualQuizPanel,
} from './AcademyExtras';
import type { AppLanguage, AppSection } from '../types/trading';

type AcademyTab =
  | 'percorso'
  | 'laboratori'
  | 'quiz_visivo'
  | 'glossario'
  | 'lezione'
  | 'quiz'
  | 'checklist'
  | 'attestato';
type LevelFilter = 'Tutti' | AcademyModuleData['level'];

interface AcademySectionProps {
  lang: AppLanguage;
  onNavigateToSection?: (section: AppSection) => void;
  isEnrolled?: boolean;
  initialTab?: AcademyTab;
  userUid?: string | null;
  studentName?: string;
  userEmail?: string | null;
  isOwner?: boolean;
  onLessonCompleted?: (completedCount: number) => void;
}

const LEVEL_FILTERS: LevelFilter[] = [
  'Tutti',
  'Principiante',
  'Intermedio',
  'Avanzato',
  'Esperto',
];

const LEVEL_TEXT_COLOR: Record<AcademyModuleData['level'], string> = {
  Principiante: 'text-emerald-400',
  Intermedio: 'text-sky-400',
  Avanzato: 'text-[#59F6DB]',
  Esperto: 'text-rose-400',
};

const AcademyModuleDiagram: React.FC<{
  module: AcademyModuleData;
  lang: AppLanguage;
}> = ({ module, lang }) => {
  const id = module.id;
  const headerText =
    lang === 'en'
      ? `Visual diagram · Module ${module.order}`
      : lang === 'es'
        ? `Esquema visual · Módulo ${module.order}`
        : `Schema visivo · Modulo ${module.order}`;
  const refText =
    lang === 'en'
      ? 'Educational reference'
      : lang === 'es'
        ? 'Referencia didáctica'
        : 'Riferimento didattico';

  return (
    <div className="desk-sub p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#59F6DB]">
          {headerText}
        </span>
        <span className="text-[11px] text-[#A3B4CD]">
          {refText}
        </span>
      </div>

      {id === 'modulo-0-leggere-il-grafico' && (
        <svg viewBox="0 0 640 150" className="w-full h-auto" role="img" aria-label="Anatomia Candela e Trend">
          <rect x="0" y="0" width="640" height="150" rx="8" fill="#060B15" />
          {/* Bullish candle */}
          <line x1="90" y1="26" x2="90" y2="124" stroke="#10B981" strokeWidth="2.5" />
          <rect x="74" y="48" width="32" height="52" rx="3" fill="#10B981" />
          <text x="90" y="138" textAnchor="middle" fill="#10B981" fontSize="10" fontFamily="JetBrains Mono, monospace">RIALZISTA</text>
          {/* Bearish candle */}
          <line x1="175" y1="26" x2="175" y2="124" stroke="#F43F5E" strokeWidth="2.5" />
          <rect x="159" y="44" width="32" height="58" rx="3" fill="#F43F5E" />
          <text x="175" y="138" textAnchor="middle" fill="#F43F5E" fontSize="10" fontFamily="JetBrains Mono, monospace">RIBASSISTA</text>
          {/* Trend HH/HL */}
          <line x1="255" y1="120" x2="600" y2="30" stroke="rgba(212,175,55,0.35)" strokeDasharray="4 4" />
          <polyline fill="none" stroke="#F4F5F7" strokeWidth="2.5" points="260,115 320,76 360,96 440,56 485,78 580,32" />
          <text x="320" y="68" textAnchor="middle" fill="#59F6DB" fontSize="10" fontFamily="JetBrains Mono, monospace">HH</text>
          <text x="360" y="110" textAnchor="middle" fill="#A3B4CD" fontSize="10" fontFamily="JetBrains Mono, monospace">HL</text>
          <text x="440" y="48" textAnchor="middle" fill="#59F6DB" fontSize="10" fontFamily="JetBrains Mono, monospace">HH</text>
          <text x="485" y="92" textAnchor="middle" fill="#A3B4CD" fontSize="10" fontFamily="JetBrains Mono, monospace">HL</text>
          <text x="580" y="24" textAnchor="middle" fill="#10B981" fontSize="10" fontFamily="JetBrains Mono, monospace">HH</text>
        </svg>
      )}

      {id === 'modulo-1-fondamenti' && (
        <svg viewBox="0 0 640 150" className="w-full h-auto" role="img" aria-label="Sessioni Forex e Liquidità">
          <rect x="0" y="0" width="640" height="150" rx="8" fill="#060B15" />
          <text x="16" y="24" fill="#59F6DB" fontSize="11" fontFamily="JetBrains Mono, monospace">Sessioni Principali (Orario CET) e Sovrapposizione</text>
          <rect x="20" y="42" width="180" height="26" rx="5" fill="rgba(56,189,248,0.16)" stroke="#38BDF8" />
          <text x="30" y="59" fill="#F1F6FF" fontSize="11">Asia / Tokyo (01:00–09:00)</text>
          <rect x="180" y="76" width="220" height="26" rx="5" fill="rgba(212,175,55,0.18)" stroke="#59F6DB" />
          <text x="190" y="93" fill="#59F6DB" fontSize="11">Londra (09:00–17:30)</text>
          <rect x="330" y="110" width="240" height="26" rx="5" fill="rgba(16,185,129,0.16)" stroke="#10B981" />
          <text x="340" y="127" fill="#A7F3D0" fontSize="11">New York (14:30–22:00)</text>
          <rect x="330" y="38" width="70" height="102" rx="4" fill="rgba(212,175,55,0.08)" stroke="#59F6DB" strokeDasharray="3 3" />
          <text x="415" y="56" fill="#10B981" fontSize="11" fontWeight="600">Overlap Londra + NY (14:30–17:30)</text>
          <text x="415" y="70" fill="#A3B4CD" fontSize="10">Massima liquidità · Spread minimo</text>
        </svg>
      )}

      {id === 'modulo-2-price-action' && (
        <svg viewBox="0 0 640 150" className="w-full h-auto" role="img" aria-label="Supporto, Resistenza e Breakout">
          <rect x="0" y="0" width="640" height="150" rx="8" fill="#060B15" />
          <line x1="20" y1="54" x2="620" y2="54" stroke="#59F6DB" strokeDasharray="5 4" />
          <text x="26" y="47" fill="#59F6DB" fontSize="10" fontFamily="JetBrains Mono, monospace">RESISTENZA → NUOVO SUPPORTO</text>
          <polyline fill="none" stroke="#F4F5F7" strokeWidth="2.5" points="25,116 95,62 150,104 220,58 290,94 355,34 420,54 510,28 595,20" />
          <circle cx="420" cy="54" r="5" fill="#10B981" />
          <text x="432" y="72" fill="#A7F3D0" fontSize="10">Retest pulito (inversione ruolo)</text>
        </svg>
      )}

      {id === 'modulo-3-indicatori-confluence' && (
        <svg viewBox="0 0 640 140" className="w-full h-auto" role="img" aria-label="Confluenza multi-fattore">
          <rect x="0" y="0" width="640" height="140" rx="8" fill="#060B15" />
          {[
            { x: 24, title: '1. Struttura 4H', sub: 'Trend e livelli chiave' },
            { x: 180, title: '2. Medie EMA', sub: 'Allineamento dinamico' },
            { x: 336, title: '3. Momentum RSI', sub: 'Conferma o divergenza' },
            { x: 492, title: '4. Trigger 15m', sub: 'Candela di ingresso' },
          ].map((step) => (
            <g key={step.title}>
              <rect x={step.x} y="34" width="128" height="72" rx="8" fill="#0E1728" stroke="rgba(255,255,255,0.12)" />
              <text x={step.x + 12} y="64" fill="#59F6DB" fontSize="11" fontWeight="600">{step.title}</text>
              <text x={step.x + 12} y="84" fill="#A3B4CD" fontSize="10">{step.sub}</text>
            </g>
          ))}
        </svg>
      )}

      {id === 'modulo-4-gestione-rischio' && (
        <svg viewBox="0 0 640 140" className="w-full h-auto" role="img" aria-label="Asimmetria del drawdown">
          <rect x="0" y="0" width="640" height="140" rx="8" fill="#060B15" />
          {[
            { label: '-10%', rec: '+11%', w: 60, color: '#10B981' },
            { label: '-20%', rec: '+25%', w: 120, color: '#10B981' },
            { label: '-30%', rec: '+43%', w: 190, color: '#F59E0B' },
            { label: '-50%', rec: '+100%', w: 360, color: '#F43F5E' },
          ].map((row, idx) => (
            <g key={row.label}>
              <text x="20" y={36 + idx * 28} fill="#F1F6FF" fontSize="11" fontFamily="JetBrains Mono, monospace">Perdita {row.label}</text>
              <rect x="130" y={24 + idx * 28} width={row.w} height="16" rx="4" fill={row.color} fillOpacity="0.8" />
              <text x={140 + row.w} y={36 + idx * 28} fill="#F4F5F7" fontSize="11" fontFamily="JetBrains Mono, monospace">serve {row.rec}</text>
            </g>
          ))}
        </svg>
      )}

      {id === 'modulo-5-strategie-operative' && (
        <svg viewBox="0 0 640 140" className="w-full h-auto" role="img" aria-label="Confronto Setup R:R">
          <rect x="0" y="0" width="640" height="140" rx="8" fill="#060B15" />
          <line x1="30" y1="88" x2="610" y2="88" stroke="#FFFFFF" strokeOpacity="0.25" strokeDasharray="4 4" />
          <rect x="90" y="88" width="120" height="32" fill="rgba(244,63,94,0.22)" stroke="#F43F5E" />
          <text x="150" y="109" textAnchor="middle" fill="#FDA4AF" fontSize="11" fontFamily="JetBrains Mono, monospace">SL: -1R</text>
          <rect x="90" y="24" width="120" height="64" fill="rgba(16,185,129,0.2)" stroke="#10B981" />
          <text x="150" y="61" textAnchor="middle" fill="#A7F3D0" fontSize="11" fontFamily="JetBrains Mono, monospace">TP: +2R (1:2)</text>
          <text x="260" y="54" fill="#59F6DB" fontSize="12" fontWeight="600">Expectancy positiva anche sotto 50% win-rate</text>
          <text x="260" y="74" fill="#A3B4CD" fontSize="11">Con R:R 1:2 basta vincere il 34% dei trade per andare in pareggio.</text>
        </svg>
      )}

      {(id === 'modulo-6-diario-backtest' ||
        id === 'modulo-7-macro-economia' ||
        id === 'modulo-8-ordini-esecuzione' ||
        id === 'modulo-9-trading-sistematico-bot') && (
        <svg viewBox="0 0 640 120" className="w-full h-auto" role="img" aria-label={module.title}>
          <rect x="0" y="0" width="640" height="120" rx="8" fill="#060B15" />
          <polyline
            fill="none"
            stroke="#59F6DB"
            strokeWidth="2.5"
            points="30,92 100,82 150,88 230,66 290,72 370,50 430,58 510,36 600,22"
          />
          <text x="30" y="28" fill="#59F6DB" fontSize="11" fontFamily="JetBrains Mono, monospace">
            {id === 'modulo-6-diario-backtest'
              ? 'CURVA DI EQUITY & VALIDAZIONE STATISTICA'
              : id === 'modulo-7-macro-economia'
                ? 'VOLATILITÀ MACRO · DXY, TASSI E BENI RIFUGIO'
                : id === 'modulo-8-ordini-esecuzione'
                  ? 'ESECUZIONE PULITA · LIMIT / STOP / PARZIALI'
                  : 'PORTAFOGLIO SISTEMATICO · REGIMI & KILL SWITCH'}
          </text>
          <text x="30" y="46" fill="#A3B4CD" fontSize="10">
            Applica le regole del modulo prima di aumentare la dimensione o la frequenza operativa.
          </text>
        </svg>
      )}
    </div>
  );
};

export const AcademySection: React.FC<AcademySectionProps> = ({
  lang,
  onNavigateToSection,
  isEnrolled = true,
  initialTab = 'percorso',
  userUid = null,
  studentName,
  userEmail = null,
  isOwner = false,
  onLessonCompleted,
}) => {
  const [progress, setProgress] = useState<AcademyProgress>(() =>
    loadAcademyProgress()
  );
  const [activeTab, setActiveTab] = useState<AcademyTab>(initialTab);
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('Tutti');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    () => ACADEMY_CURRICULUM[0].id
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    () => ACADEMY_CURRICULUM[0].lessons[0].id
  );
  const [expandedModuleId, setExpandedModuleId] = useState<string>(
    () => ACADEMY_CURRICULUM[0].id
  );
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return subscribeDataSync([SYNC_KEYS.academyProgress], () => {
      const local = loadAcademyProgress();
      setProgress((prev) => mergeAcademyProgress(prev, local));
    });
  }, []);

  useEffect(() => {
    if (!userUid) return;
    let cancelled = false;
    (async () => {
      try {
        const remote = await fetchAcademyProgressRemote(userUid);
        if (cancelled) return;
        const local = loadAcademyProgress();
        const merged = mergeAcademyProgress(local, remote);
        setProgress(merged);
        saveAcademyProgress(merged);
        if (
          !remote ||
          merged.completedLessonIds.length > (remote.completedLessonIds?.length ?? 0) ||
          (merged.visualQuizBestPct ?? 0) > (remote.visualQuizBestPct ?? 0)
        ) {
          await persistAcademyProgressRemote(userUid, merged);
        }
      } catch {
        // Offline or unauthenticated fallback remains local
      }
    })();

    const unsubRemote = subscribeAcademyProgressRemote(userUid, (remote) => {
      if (cancelled) return;
      const merged = mergeAcademyProgress(loadAcademyProgress(), remote);
      setProgress(merged);
      saveAcademyProgress(merged);
    });

    return () => {
      cancelled = true;
      unsubRemote();
    };
  }, [userUid]);

  const persistProgress = (next: AcademyProgress) => {
    setProgress(next);
    saveAcademyProgress(next);
    if (userUid) {
      void persistAcademyProgressRemote(userUid, next).catch(() => {
        // Keep local progress if cloud sync fails temporarily
      });
    }
  };

  const totalLessons = useMemo(
    () => ACADEMY_CURRICULUM.reduce((acc, m) => acc + m.lessons.length, 0),
    []
  );
  const totalMinutes = useMemo(
    () => ACADEMY_CURRICULUM.reduce((acc, m) => acc + m.durationMinutes, 0),
    []
  );
  const completedCount = progress.completedLessonIds.length;
  const overallPct =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  const isLessonFreePreview = (lessonId: string) =>
    lessonId === 'les-0-1' || lessonId === 'les-1-1';

  const currentModule =
    ACADEMY_CURRICULUM.find((m) => m.id === selectedModuleId) ??
    ACADEMY_CURRICULUM[0];
  const currentLesson =
    currentModule.lessons.find((l) => l.id === selectedLessonId) ??
    currentModule.lessons[0];

  const isCurrentLessonLocked =
    !isEnrolled && !isLessonFreePreview(currentLesson.id);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ACADEMY_CURRICULUM.filter((m) => {
      if (levelFilter !== 'Tutti' && m.level !== levelFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        m.lessons.some((l) => l.title.toLowerCase().includes(q))
      );
    });
  }, [levelFilter, searchQuery]);

  const allLessonRefs = useMemo(
    () =>
      ACADEMY_CURRICULUM.flatMap((m) =>
        m.lessons.map((l) => ({ moduleId: m.id, lessonId: l.id }))
      ),
    []
  );

  const currentFlatIndex = allLessonRefs.findIndex(
    (r) => r.lessonId === currentLesson.id
  );
  const prevRef = currentFlatIndex > 0 ? allLessonRefs[currentFlatIndex - 1] : null;
  const nextRef =
    currentFlatIndex >= 0 && currentFlatIndex < allLessonRefs.length - 1
      ? allLessonRefs[currentFlatIndex + 1]
      : null;

  const openLesson = (moduleId: string, lessonId: string) => {
    setSelectedModuleId(moduleId);
    setSelectedLessonId(lessonId);
    setActiveTab('lezione');
    persistProgress({
      ...progress,
      lastLessonId: lessonId,
    });
  };

  const openQuiz = (moduleId: string) => {
    setSelectedModuleId(moduleId);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setActiveTab('quiz');
  };

  const toggleLessonComplete = (lessonId: string) => {
    const exists = progress.completedLessonIds.includes(lessonId);
    const completedLessonIds = exists
      ? progress.completedLessonIds.filter((id) => id !== lessonId)
      : [...progress.completedLessonIds, lessonId];
    persistProgress({ ...progress, completedLessonIds });
    if (!exists && onLessonCompleted) {
      onLessonCompleted(completedLessonIds.length);
    }

    if (!exists && userUid) {
      const mod1 = ACADEMY_CURRICULUM.find((m) => m.id === 'modulo-1-fondamenti');
      if (
        mod1 &&
        mod1.lessons.length > 0 &&
        mod1.lessons.every((l) => completedLessonIds.includes(l.id))
      ) {
        void awardMilestoneCredits({
          uid: userUid,
          displayName: studentName,
          email: userEmail,
          milestone: 'academy_mod1',
        }).catch(() => {});
      }
    }
  };

  const handleResume = () => {
    if (progress.lastLessonId) {
      const ref = allLessonRefs.find((r) => r.lessonId === progress.lastLessonId);
      if (ref) {
        openLesson(ref.moduleId, ref.lessonId);
        return;
      }
    }
    const firstUnfinished = allLessonRefs.find(
      (r) => !progress.completedLessonIds.includes(r.lessonId)
    );
    if (firstUnfinished) {
      openLesson(firstUnfinished.moduleId, firstUnfinished.lessonId);
    } else {
      openLesson(ACADEMY_CURRICULUM[0].id, ACADEMY_CURRICULUM[0].lessons[0].id);
    }
  };

  const handleSubmitQuiz = () => {
    const total = currentModule.quiz.questions.length;
    const correct = currentModule.quiz.questions.reduce(
      (acc, q) => acc + (quizAnswers[q.id] === q.correctAnswerIndex ? 1 : 0),
      0
    );
    const passed = total > 0 && correct / total >= 0.66;
    const prevBest = progress.quizScores[currentModule.id];
    const shouldReplace = !prevBest || correct >= prevBest.score;

    const missedSet = new Set(progress.missedQuestionIds ?? []);
    for (const q of currentModule.quiz.questions) {
      if (quizAnswers[q.id] === q.correctAnswerIndex) {
        missedSet.delete(q.id);
      } else {
        missedSet.add(q.id);
      }
    }

    persistProgress({
      ...progress,
      missedQuestionIds: Array.from(missedSet).slice(0, 100),
      quizScores: {
        ...progress.quizScores,
        [currentModule.id]: shouldReplace
          ? {
              score: correct,
              total,
              passed,
              dateIso: new Date().toISOString().slice(0, 10),
            }
          : prevBest,
      },
    });
    if (passed && userUid && currentModule.id === 'modulo-1-fondamenti') {
      void awardMilestoneCredits({
        uid: userUid,
        displayName: studentName,
        email: userEmail,
        milestone: 'academy_mod1',
      }).catch(() => {});
    }
    setQuizSubmitted(true);
  };

  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const passedQuizzes = Object.values(progress.quizScores).filter(
    (s) => s.passed
  ).length;

  const tTab = (it: string, en: string, es: string) =>
    isEn ? en : isEs ? es : it;

  return (
    <div className="space-y-6">
      {/* Header Band — Clean single-elevation obsidian + gold */}
      <header className="desk-surface p-5 space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <p className="text-xs font-medium text-[#59F6DB]">
              {tTab('Formazione APM Trading Lab', 'APM Trading Academy', 'Formación APM Trading Lab')}
              {' · '}
              {tTab('Da Principiante a Esperto', 'Beginner to Expert', 'De Principiante a Experto')}
            </p>
            <h1 className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-white">
              {tTab(
                'Scuola di Trading: dalla lettura del grafico ai sistemi quantitativi',
                'Complete Trading School & Interactive Labs',
                'Escuela de Trading: de la lectura de gráficos a sistemas cuantitativos'
              )}
            </h1>
            <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed">
              {tTab(
                '10 moduli progressivi partendo da zero (candele, timeframe, trend e supporti) fino a gestione rischio, ordini, macro-economia e logica dei bot multi-strategia.',
                '10 progressive modules, 30 structured lessons, interactive candlestick/risk/order simulators, visual chart quiz, glossary, and cloud-synced progress.',
                '10 módulos progresivos desde cero hasta gestión del riesgo, órdenes, macroeconomía, quiz visual y glosario.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onNavigateToSection && (
              <button
                type="button"
                onClick={() => onNavigateToSection('strategia')}
                className="desk-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-2 whitespace-nowrap"
              >
                <PlayCircle className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>{tTab('Allenati in Bar Replay', 'Train in Bar Replay', 'Practicar en Bar Replay')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('laboratori')}
              className="desk-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-2 whitespace-nowrap"
            >
              <FlaskConical className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
              <span>{tTab('Laboratori Interattivi', 'Interactive Labs', 'Laboratorios')}</span>
            </button>
            <button
              type="button"
              onClick={handleResume}
              className="desk-btn-gold px-3.5 py-2 text-xs inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {completedCount > 0
                  ? tTab('Riprendi percorso', 'Resume course', 'Reanudar curso')
                  : tTab('Inizia da Zero', 'Start from Zero', 'Empezar desde Cero')}
              </span>
            </button>
          </div>
        </div>

        {/* Hairline KPI Strip */}
        <div className="pt-3 border-t border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-[#A3B4CD]">
              {tTab('Moduli strutturati', 'Structured modules', 'Módulos estructurados')}
            </span>
            <p className="text-lg font-mono font-semibold tabular-nums text-white mt-0.5">
              {ACADEMY_CURRICULUM.length}
            </p>
          </div>
          <div>
            <span className="text-[#A3B4CD]">
              {tTab('Lezioni completate', 'Lessons completed', 'Lecciones completadas')}
            </span>
            <p className="text-lg font-mono font-semibold tabular-nums text-white mt-0.5">
              {completedCount}/{totalLessons}
              <span className="text-xs font-normal text-[#A3B4CD] ml-1.5">
                ({overallPct}%)
              </span>
            </p>
          </div>
          <div>
            <span className="text-[#A3B4CD]">
              {tTab('Quiz superati', 'Quizzes passed', 'Cuestionarios aprobados')}
            </span>
            <p className="text-lg font-mono font-semibold tabular-nums text-[#59F6DB] mt-0.5">
              {passedQuizzes}/{ACADEMY_CURRICULUM.length}
            </p>
          </div>
          <div>
            <span className="text-[#A3B4CD]">
              {tTab('Durata stimata', 'Estimated time', 'Duración estimada')}
            </span>
            <p className="text-lg font-mono font-semibold tabular-nums text-white mt-0.5">
              {Math.round(totalMinutes / 60)}h {totalMinutes % 60}m
            </p>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full bg-[#59F6DB] transition-all duration-300"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </header>

      {/* Primary Workspace Tabs — All Visible Without Scrolling */}
      <nav
        aria-label={tTab('Sezioni Academy', 'Academy sections', 'Secciones Academy')}
        className="flex flex-wrap items-center gap-1.5 py-2.5 border-b border-white/[0.08] print:hidden"
      >
        {[
          { id: 'percorso' as AcademyTab, label: tTab('Percorso Completo', 'Curriculum', 'Temario'), icon: GraduationCap },
          { id: 'laboratori' as AcademyTab, label: tTab('Laboratori', 'Labs', 'Laboratorios'), icon: FlaskConical },
          { id: 'quiz_visivo' as AcademyTab, label: tTab('Quiz Visivo', 'Visual Quiz', 'Quiz Visual'), icon: Eye },
          { id: 'glossario' as AcademyTab, label: tTab('Glossario A–Z', 'Glossary A–Z', 'Glosario A–Z'), icon: BookA },
          { id: 'lezione' as AcademyTab, label: tTab('Lezione', 'Lesson', 'Lección'), icon: BookOpen },
          { id: 'quiz' as AcademyTab, label: tTab('Quiz Moduli', 'Module Quiz', 'Quiz Módulos'), icon: HelpCircle },
          { id: 'checklist' as AcademyTab, label: tTab('Checklist', 'Checklist', 'Checklist'), icon: ListChecks },
          { id: 'attestato' as AcademyTab, label: tTab('Certificato', 'Certificate', 'Certificado'), icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap border transition-colors ${
                active
                  ? 'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB] font-semibold'
                  : 'bg-[#080E1B] border-white/[0.07] text-[#C5CBD6] hover:text-white hover:border-white/[0.2]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: PERCORSO COMPLETO */}
      {activeTab === 'percorso' && (
        <div className="space-y-5">
          {/* Filters + Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1">
              {LEVEL_FILTERS.map((lvl) => {
                const active = levelFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                        : 'text-[#A3B4CD] hover:text-white hover:bg-white/[0.04]'
                    }`}
                  >
                    {tAcademyLevelFilter(lvl, lang)}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full md:w-72">
              <Search
                className="h-3.5 w-3.5 text-[#A3B4CD] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'Search module or lesson...'
                    : lang === 'es'
                      ? 'Buscar módulo o lección...'
                      : 'Cerca modulo o lezione...'
                }
                aria-label={
                  lang === 'en'
                    ? 'Search curriculum'
                    : lang === 'es'
                      ? 'Buscar en el programa'
                      : 'Cerca nel percorso formativo'
                }
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#0E1728] border border-white/[0.08] text-xs text-white placeholder:text-[#636872] focus:outline-none focus:border-[#59F6DB]/60"
              />
            </div>
          </div>

          {!isEnrolled && (
            <div className="desk-surface px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[#C5CBD6]">
                {lang === 'en' ? (
                  <>
                    Free preview active for core lessons <strong className="text-white">Reading Charts from Zero</strong>, <strong className="text-white">Forex Sessions</strong>, and the <strong className="text-white">Interactive Labs</strong>.
                  </>
                ) : lang === 'es' ? (
                  <>
                    Vista previa gratuita activa para <strong className="text-white">Leer el Gráfico desde Cero</strong>, <strong className="text-white">Sesiones Forex</strong> y los <strong className="text-white">Laboratorios Interactivos</strong>.
                  </>
                ) : (
                  <>
                    Anteprima gratuita attiva per le lezioni base <strong className="text-white">Leggere il Grafico da Zero</strong>, <strong className="text-white">Sessioni Forex</strong> e i <strong className="text-white">Laboratori Interattivi</strong>.
                  </>
                )}
              </span>
              {onNavigateToSection && (
                <button
                  type="button"
                  onClick={() => onNavigateToSection('account')}
                  className="desk-btn-gold px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'en'
                      ? 'Unlock all free'
                      : lang === 'es'
                        ? 'Desbloquear gratis'
                        : 'Sblocca tutto gratis'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Hairline Syllabus List */}
          <div className="desk-surface divide-y divide-white/[0.06] overflow-hidden">
            {filteredModules.map((mod) => {
              const modDone = mod.lessons.filter((l) =>
                progress.completedLessonIds.includes(l.id)
              ).length;
              const isExpanded = expandedModuleId === mod.id || Boolean(searchQuery.trim());
              const quizEntry = progress.quizScores[mod.id];
              const quizPct = quizEntry && quizEntry.total > 0
                ? Math.round((quizEntry.score / quizEntry.total) * 100)
                : undefined;

              return (
                <div key={mod.id} className="bg-[#0E1728]">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedModuleId(isExpanded ? '' : mod.id)
                    }
                    className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="font-mono text-[#A3B4CD] tabular-nums">
                          {String(mod.order).padStart(2, '0')}
                        </span>
                        <span className={LEVEL_TEXT_COLOR[mod.level]}>
                          {tAcademyLevel(mod.level, lang)}
                        </span>
                        <span className="text-[#4B505A]" aria-hidden="true">·</span>
                        <span className="text-[#A3B4CD] inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {mod.durationMinutes} min
                        </span>
                        {quizEntry && quizPct !== undefined && (
                          <>
                            <span className="text-[#4B505A]" aria-hidden="true">·</span>
                            <span className={quizEntry.passed ? 'text-emerald-400 font-mono' : 'text-amber-300 font-mono'}>
                              Quiz {quizPct}%
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="text-base font-display font-semibold text-white">
                        {tAcademyModuleTitle(mod, lang)}
                      </h2>
                      <p className="text-xs text-[#A3B4CD] line-clamp-2 max-w-3xl">
                        {tAcademyModuleSummary(mod, lang)}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-[#C5CBD6]">
                        {modDone}/{mod.lessons.length} {tTab('lezioni', 'lessons', 'lecciones')}
                      </span>
                      <ChevronRight
                        className={`h-4 w-4 text-[#A3B4CD] transition-transform ${
                          isExpanded ? 'rotate-90 text-[#59F6DB]' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 pt-1 space-y-3 bg-[#080E1B] border-t border-white/[0.05]">
                      <div className="divide-y divide-white/[0.05]">
                        {mod.lessons.map((les) => {
                          const done = progress.completedLessonIds.includes(les.id);
                          const locked = !isEnrolled && !isLessonFreePreview(les.id);
                          return (
                            <div
                              key={les.id}
                              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                            >
                              <button
                                type="button"
                                onClick={() => openLesson(mod.id, les.id)}
                                className="flex items-start gap-3 text-left group min-w-0"
                              >
                                {done ? (
                                  <CheckCircle2
                                    className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : locked ? (
                                  <Lock
                                    className="h-4 w-4 text-[#636872] mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Play
                                    className="h-4 w-4 text-[#59F6DB] mt-0.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[#F1F6FF] group-hover:text-white transition-colors">
                                    {tAcademyLessonTitle(les, lang)}
                                  </p>
                                  <p className="text-xs text-[#A3B4CD] mt-0.5">
                                    {les.objective}
                                  </p>
                                </div>
                              </button>

                              <div className="flex items-center gap-3 pl-7 sm:pl-0 shrink-0 text-xs">
                                <span className="font-mono tabular-nums text-[#A3B4CD]">
                                  {les.durationMinutes} min
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openLesson(mod.id, les.id)}
                                  className="text-[#59F6DB] hover:text-white font-medium whitespace-nowrap"
                                >
                                  {done
                                    ? tTab('Rileggi', 'Review', 'Releer')
                                    : locked
                                      ? tTab('Anteprima', 'Preview', 'Vista previa')
                                      : tTab('Apri', 'Open', 'Abrir')}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => openQuiz(mod.id)}
                          className="desk-btn-ghost px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                          <span>
                            {tTab(
                              `Vai al Quiz Modulo ${mod.order}`,
                              `Take Module ${mod.order} Quiz`,
                              `Ir al Quiz Módulo ${mod.order}`
                            )}
                          </span>
                        </button>

                        {onNavigateToSection && (
                          <button
                            type="button"
                            onClick={() => onNavigateToSection(mod.toolLink.sectionId)}
                            className="text-xs text-[#A3B4CD] hover:text-white inline-flex items-center gap-1.5"
                          >
                            <span>
                              {tTab('Strumento collegato:', 'Linked tool:', 'Herramienta vinculada:')}{' '}
                              {mod.toolLink.label}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {filteredModules.length === 0 && (
              <div className="p-8 text-center text-sm text-[#A3B4CD]">
                Nessun modulo trovato con i filtri attuali.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LABORATORI INTERATTIVI */}
      {activeTab === 'laboratori' && <AcademyInteractiveLabs />}

      {/* TAB 2B: QUIZ VISIVO SUI GRAFICI */}
      {activeTab === 'quiz_visivo' && (
        <AcademyVisualQuizPanel
          bestPct={progress.visualQuizBestPct}
          onFinishScore={(pct) => {
            const best = Math.max(progress.visualQuizBestPct ?? 0, pct);
            persistProgress({ ...progress, visualQuizBestPct: best });
          }}
        />
      )}

      {/* TAB 2C: GLOSSARIO A-Z */}
      {activeTab === 'glossario' && <AcademyGlossaryPanel />}

      {/* TAB 3: LETTORE LEZIONE */}
      {activeTab === 'lezione' && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Side Lesson Index */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="desk-surface p-4 space-y-3">
              <p className="text-xs font-medium text-[#59F6DB]">
                {tTab('Modulo', 'Module', 'Módulo')} {currentModule.order} · {tAcademyLevel(currentModule.level, lang)}
              </p>
              <h2 className="text-base font-display font-semibold text-white">
                {tAcademyModuleTitle(currentModule, lang)}
              </h2>
              <div className="divide-y divide-white/[0.06]">
                {currentModule.lessons.map((les) => {
                  const active = les.id === currentLesson.id;
                  const done = progress.completedLessonIds.includes(les.id);
                  return (
                    <button
                      key={les.id}
                      type="button"
                      onClick={() => openLesson(currentModule.id, les.id)}
                      className={`w-full py-2.5 text-left flex items-start gap-2.5 transition-colors ${
                        active ? 'text-[#59F6DB]' : 'text-[#C5CBD6] hover:text-white'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <span className="font-mono text-xs text-[#636872] mt-0.5 shrink-0">
                          {les.order}.
                        </span>
                      )}
                      <span className="text-xs font-medium leading-snug">
                        {tAcademyLessonTitle(les, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/[0.06] space-y-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('laboratori')}
                  className="desk-btn-ghost w-full px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                  <span>{tTab('Pratica nel Laboratorio', 'Practice in the Lab', 'Practicar en el Laboratorio')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openQuiz(currentModule.id)}
                  className="desk-btn-ghost w-full px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                  <span>{tTab('Fai il Quiz del Modulo', 'Take Module Quiz', 'Hacer el Quiz del Módulo')}</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Editorial Reader */}
          <article className="lg:col-span-8 desk-surface p-6 space-y-6">
            {isCurrentLessonLocked ? (
              <div className="py-12 text-center space-y-4">
                <Lock className="h-8 w-8 text-[#59F6DB] mx-auto" aria-hidden="true" />
                <h3 className="text-xl font-display font-semibold text-white">
                  {lang === 'en'
                    ? 'Sign in free with Google to unlock all 30 lessons'
                    : lang === 'es'
                      ? 'Inicia sesión gratis con Google para desbloquear las 30 lecciones'
                      : 'Completa il profilo per sbloccare tutte le 30 lezioni'}
                </h3>
                <p className="text-sm text-[#A3B4CD] max-w-md mx-auto">
                  {lang === 'en'
                    ? 'Free registration unlocks all 10 modules from beginner to advanced, quiz progress saving, and the Trading Journal.'
                    : lang === 'es'
                      ? 'El registro gratuito abre los 10 módulos, el guardado de cuestionarios y el Trading Journal.'
                      : 'La registrazione gratuita ti apre tutti i moduli da Principiante a Esperto, il salvataggio dei quiz e il Trading Journal.'}
                </p>
                {onNavigateToSection && (
                  <button
                    type="button"
                    onClick={() => onNavigateToSection('account')}
                    className="desk-btn-gold px-5 py-2.5 text-xs inline-flex items-center gap-2"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {lang === 'en'
                        ? 'Continue with Google'
                        : lang === 'es'
                          ? 'Continuar con Google'
                          : 'Registrati o Accedi'}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-2 pb-4 border-b border-white/[0.06]">
                  <p className="text-xs text-[#A3B4CD] font-mono">
                    {tAcademyModuleBadge(currentModule, lang)} ·{' '}
                    {lang === 'en' ? 'Lesson' : lang === 'es' ? 'Lección' : 'Lezione'}{' '}
                    {currentLesson.order} · {currentLesson.durationMinutes} min
                  </p>
                  <h2 className="text-2xl font-display font-semibold text-white leading-snug">
                    {tAcademyLessonTitle(currentLesson, lang)}
                  </h2>
                  <p className="text-sm text-[#D4D7DE]">
                    {tTab('Obiettivo:', 'Goal:', 'Objetivo:')} {currentLesson.objective}
                  </p>
                </div>

                <AcademyModuleDiagram module={currentModule} lang={lang} />

                <div className="space-y-4 max-w-3xl text-[15px] text-[#D4D7DE] leading-relaxed">
                  {currentLesson.content.map((para, i) => (
                    <p key={i} className="whitespace-pre-line">
                      {para}
                    </p>
                  ))}
                </div>

                {/* Practical Example */}
                <div className="desk-sub p-5 space-y-2">
                  <p className="text-xs font-semibold text-[#59F6DB]">
                    {tTab('Esempio pratico', 'Practical example', 'Ejemplo práctico')} · {currentLesson.practicalExample.instrument} ({currentLesson.practicalExample.market})
                  </p>
                  <p className="text-sm text-white">
                    {currentLesson.practicalExample.scenario}
                  </p>
                  <p className="text-sm text-[#C5CBD6]">
                    {currentLesson.practicalExample.action}
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#59F6DB] pt-1">
                    {currentLesson.practicalExample.numbers}
                  </p>
                </div>

                {/* Common Mistake */}
                <div className="p-4 rounded-lg bg-rose-500/[0.07] border border-rose-500/20 space-y-1">
                  <p className="text-xs font-semibold text-rose-300 inline-flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tTab('Errore comune da evitare', 'Common mistake to avoid', 'Error común a evitar')}</span>
                  </p>
                  <p className="text-sm text-[#F1F6FF]">
                    {currentLesson.commonMistake}
                  </p>
                </div>

                {/* Key Takeaways */}
                <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                  <p className="text-xs font-semibold text-white">
                    {tTab('3 concetti da ricordare', '3 key takeaways', '3 conceptos clave')}
                  </p>
                  <ul className="space-y-1.5 text-sm text-[#C5CBD6]">
                    {currentLesson.keyTakeaways.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Controls */}
                <div className="pt-5 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggleLessonComplete(currentLesson.id)}
                    className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors ${
                      progress.completedLessonIds.includes(currentLesson.id)
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'desk-btn-gold'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {progress.completedLessonIds.includes(currentLesson.id)
                        ? tTab('Lezione completata', 'Lesson completed', 'Lección completada')
                        : tTab('Segna come completata', 'Mark as completed', 'Marcar como completada')}
                    </span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!prevRef}
                      onClick={() =>
                        prevRef && openLesson(prevRef.moduleId, prevRef.lessonId)
                      }
                      className="desk-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      <span>{tTab('Precedente', 'Previous', 'Anterior')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!nextRef}
                      onClick={() =>
                        nextRef && openLesson(nextRef.moduleId, nextRef.lessonId)
                      }
                      className="desk-btn-ghost px-3 py-2 text-xs inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <span>{tTab('Successiva', 'Next', 'Siguiente')}</span>
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </article>
        </div>
      )}

      {/* TAB 4: QUIZ VERIFICA */}
      {activeTab === 'quiz' && (
        <div className="space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center gap-2">
            {ACADEMY_CURRICULUM.map((m) => {
              const active = m.id === currentModule.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openQuiz(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                    active
                      ? 'bg-[#59F6DB] text-[#060B15] font-semibold'
                      : 'bg-[#0E1728] border border-white/[0.08] text-[#A3B4CD] hover:text-white'
                  }`}
                >
                  M{m.order}
                </button>
              );
            })}
          </div>

          <div className="desk-surface p-6 space-y-6">
            <div className="space-y-1 pb-4 border-b border-white/[0.06]">
              <h2 className="text-xl font-display font-semibold text-white">
                {currentModule.quiz.title}
              </h2>
              <p className="text-xs text-[#A3B4CD]">
                {currentModule.quiz.description}
              </p>
            </div>

            <div className="space-y-6">
              {currentModule.quiz.questions.map((q, qIdx) => {
                const chosen = quizAnswers[q.id];
                const isRight = chosen === q.correctAnswerIndex;
                return (
                  <div key={q.id} className="space-y-3">
                    <p className="text-sm font-medium text-white">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="grid gap-2">
                      {q.options.map((opt, oIdx) => {
                        const selected = chosen === oIdx;
                        let style =
                          'bg-[#080E1B] border-white/[0.08] text-[#D4D7DE] hover:border-white/[0.2]';
                        if (quizSubmitted) {
                          if (oIdx === q.correctAnswerIndex) {
                            style =
                              'bg-emerald-500/12 border-emerald-500/40 text-emerald-200';
                          } else if (selected && !isRight) {
                            style =
                              'bg-rose-500/12 border-rose-500/40 text-rose-200';
                          }
                        } else if (selected) {
                          style =
                            'bg-[#59F6DB]/15 border-[#59F6DB]/60 text-[#59F6DB]';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() =>
                              setQuizAnswers((prev) => ({
                                ...prev,
                                [q.id]: oIdx,
                              }))
                            }
                            className={`px-4 py-2.5 rounded-lg border text-left text-xs transition-colors ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {quizSubmitted && (
                      <p className="text-xs text-[#C5CBD6] pl-1 leading-relaxed">
                        <strong className={isRight ? 'text-emerald-400' : 'text-rose-400'}>
                          {isRight
                            ? tTab('Corretto · ', 'Correct · ', 'Correcto · ')
                            : tTab('Da rivedere · ', 'Review · ', 'Revisar · ')}
                        </strong>
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              {!quizSubmitted ? (
                <button
                  type="button"
                  disabled={
                    Object.keys(quizAnswers).length <
                    currentModule.quiz.questions.length
                  }
                  onClick={handleSubmitQuiz}
                  className="desk-btn-gold px-5 py-2.5 text-xs disabled:opacity-40"
                >
                  {tTab('Verifica risposte', 'Check answers', 'Verificar respuestas')}
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-sm font-mono tabular-nums text-[#59F6DB]">
                    {tTab('Miglior punteggio:', 'Best score:', 'Mejor puntuación:')}{' '}
                    {(() => {
                      const entry = progress.quizScores[currentModule.id];
                      return entry && entry.total > 0
                        ? `${entry.score}/${entry.total} (${Math.round((entry.score / entry.total) * 100)}%)`
                        : '0%';
                    })()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizSubmitted(false);
                    }}
                    className="desk-btn-ghost px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tTab('Ripeti quiz', 'Retry quiz', 'Repetir quiz')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: CHECKLIST PRE-TRADE */}
      {activeTab === 'checklist' && (
        <div className="desk-surface p-5">
          <PreTradeChecklist
            lang={lang}
            userUid={userUid}
            userDisplayName={studentName}
            userEmail={userEmail}
            onOpenCalculator={
              onNavigateToSection ? () => onNavigateToSection('calcolatore') : undefined
            }
            onOpenJournal={
              onNavigateToSection ? () => onNavigateToSection('journal') : undefined
            }
          />
        </div>
      )}

      {/* TAB 6: CERTIFICATO UFFICIALE & RIPASSO ERRORI */}
      {activeTab === 'attestato' && (
        <AcademyCertificatePanel
          progress={progress}
          studentName={studentName}
          userUid={userUid}
          lang={lang}
          isOwner={isOwner}
          onNavigateToSection={onNavigateToSection}
        />
      )}
    </div>
  );
};
