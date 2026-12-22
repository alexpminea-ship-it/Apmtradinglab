import React, { useState, useEffect } from 'react';
import type { User } from 'firebase/auth';
import {
  Sparkles,
  Rocket,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  Cpu,
  Star,
  Check,
  Lock,
  Calendar,
  Compass,
  Calculator,
  BookOpen,
  BookMarked,
  Activity,
  Layers,
} from 'lucide-react';
import type {
  AppLanguage,
  AppLaunchConfig,
  AppSection,
  AssetClass,
  ExperienceLevel,
  MarketCategory,
  UnlockableSection,
  UserProfileData,
  WaitlistSubscriberRecord,
} from '../types/trading';
import { joinWaitlist } from '../services/waitlistService';
import { getTranslations, tExperience, tMarket } from '../i18n/translations';
import {
  ALL_MARKET_CLASSES,
  ALL_UNLOCKABLE_SECTIONS,
} from '../utils/accessControl';
import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import {
  tAcademyLessonTitle,
  tAcademyLevel,
  tAcademyModuleBadge,
  tAcademyModuleTitle,
} from '../data/academyCurriculumI18n';
import {
  buildUserReferralCode,
  getCapturedReferralCode,
  resolveActiveReferralCode,
} from '../utils/referral';
import { ReferralInviteCard } from './ReferralInviteCard';

interface WaitlistSectionProps {
  authUser: User | null;
  userProfile: UserProfileData | null;
  lang: AppLanguage;
  launchConfig: AppLaunchConfig;
  ticket: WaitlistSubscriberRecord | null;
  onTicketCreated: (ticket: WaitlistSubscriberRecord) => void;
  onNavigateToSection: (section: AppSection) => void;
  onOpenPrivacyPolicy?: () => void;
  incomingReferralCode?: string | null;
}

const EXPERIENCE_CHOICES: ExperienceLevel[] = [
  'Principiante',
  'Intermedio',
  'Avanzato',
];

export const WaitlistSection: React.FC<WaitlistSectionProps> = ({
  authUser,
  userProfile,
  lang,
  launchConfig,
  ticket,
  onTicketCreated,
  onNavigateToSection,
  onOpenPrivacyPolicy,
  incomingReferralCode = null,
}) => {
  const t = getTranslations(lang);
  const isEn = lang === 'en';
  const isEs = lang === 'es';
  const pick = (en: string, es: string, it: string) => (isEn ? en : isEs ? es : it);
  const activeIncomingRef = incomingReferralCode ?? getCapturedReferralCode();

  const [name, setName] = useState(
    userProfile?.displayName || authUser?.displayName || ''
  );
  const [email, setEmail] = useState(authUser?.email || '');
  const [selectedCategories, setSelectedCategories] = useState<AssetClass[]>(
    userProfile?.preferredMarket
      ? [userProfile.preferredMarket]
      : ['Forex', 'Metalli']
  );
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    userProfile?.experienceLevel || 'Principiante'
  );
  const [notes, setNotes] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (userProfile) {
      if (!name) setName(userProfile.displayName);
      if (userProfile.experienceLevel) {
        setExperienceLevel(userProfile.experienceLevel);
      }
    }
    if (authUser?.email && !email) {
      setEmail(authUser.email);
    }
  }, [userProfile, authUser]);

  const toggleCategory = (cat: AssetClass) => {
    setSelectedCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((item) => item !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim().length < 2) {
      setError(
        pick(
          'Please enter your full name.',
          'Introduce tu nombre completo.',
          'Inserisci il tuo nome completo.'
        )
      );
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError(
        pick(
          'Please enter a valid email address.',
          'Introduce una dirección de correo válida.',
          'Inserisci un indirizzo email valido.'
        )
      );
      return;
    }
    if (!privacyConsent) {
      setError(
        pick(
          'Please accept the privacy policy to join the early access list.',
          'Debes aceptar la política de privacidad para unirte a la lista.',
          'È necessario accettare l’informativa sulla privacy per iscriversi alla lista d’attesa.'
        )
      );
      return;
    }

    setLoading(true);
    setError('');

    const primaryMarket: MarketCategory =
      selectedCategories.length === ALL_MARKET_CLASSES.length
        ? 'Tutti'
        : selectedCategories[0] ?? 'Forex';

    try {
      const res = await joinWaitlist({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        preferredMarket: primaryMarket,
        interestedCategories: selectedCategories,
        experienceLevel,
        notes: notes.trim() || undefined,
        referredByCode: activeIncomingRef ?? undefined,
      });
      onTicketCreated(res);
    } catch {
      setError(
        pick(
          'Unable to complete your early access signup. Please try again.',
          'No se pudo completar el registro. Inténtalo de nuevo.',
          'Impossibile completare la registrazione alla lista d’attesa. Riprova.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const unlockedSections = ALL_UNLOCKABLE_SECTIONS.filter((sec) =>
    launchConfig.fullLaunch ? true : launchConfig.unlockedSections.includes(sec)
  );

  const unlockedMarkets = ALL_MARKET_CLASSES.filter((m) =>
    launchConfig.fullLaunch ? true : launchConfig.unlockedMarkets.includes(m)
  );

  return (
    <div className="space-y-8 max-w-4xl mx-auto py-2">
      {/* Top Banner / Announcement */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-[#59F6DB]/20 via-[#59F6DB]/10 to-transparent border border-[#59F6DB]/40 p-5 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono uppercase tracking-wider text-[#59F6DB]">
              <span className="inline-flex items-center gap-1.5">
                <Rocket className="h-3.5 w-3.5 text-[#59F6DB]" aria-hidden="true" />
                <span>
                  {pick(
                    'Official Pre-Launch · Free Early Access',
                    'Pre-Lanzamiento Oficial · Acceso Anticipado Gratis',
                    'Pre-Lancio Ufficiale · Accesso Anticipato'
                  )}
                </span>
              </span>
              <span className="text-[#A3B4CD]" aria-hidden="true">·</span>
              <span className="text-[#57EDC4] inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                <span>{pick('Q1 2027 Release', 'Lanzamiento Q1 2027', 'Rilascio Q1 2027')}</span>
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F1F6FF] tracking-tight">
              {pick(
                'Roadmap & Early Access — APM Trading Lab',
                'Hoja de Ruta y Acceso Anticipado — APM Trading Lab',
                "Unisciti alla Lista d'Attesa di APM Trading Lab"
              )}
            </h2>
            <p className="text-xs sm:text-sm text-[#A3B4CD] max-w-2xl leading-relaxed">
              {pick(
                'An educational suite for disciplined traders: pure price action charts, exact lot sizing, a trading journal with P&L calendar, and a 10-module Academy from beginner to advanced with interactive labs. Sign up free to unlock early access and reserve your spot for the official launch.',
                'La suite educativa para traders disciplinados: gráficos de price action pura, cálculo exacto de lotes, diario de trading con calendario P&L y una Academia de 10 módulos con laboratorios interactivos. Regístrate gratis para desbloquear el acceso anticipado y reservar tu lugar.',
                "La suite educativa per trader disciplinati: grafici con price action pura, calcolo millimetrico dei lotti, trading journal con calendario P&L e accademia da principiante a esperto in 10 moduli con laboratori interattivi. Iscriviti per sbloccare l'anteprima gratuita e riservare l'accesso al rilascio ufficiale."
              )}
            </p>
          </div>

          <div className="shrink-0 flex md:flex-col items-center gap-2">
            <div className="px-5 py-3.5 rounded-xl bg-[#060B15]/90 border border-white/[0.12] text-center min-w-[140px]">
              <span className="text-[11px] text-[#A3B4CD] block font-mono">
                {pick('Early Access', 'Inscripciones', 'Stato Iscrizioni')}
              </span>
              <span className="text-xl sm:text-2xl font-mono tabular-nums font-black text-[#59F6DB]">
                {ticket ? `#${ticket.queueNumber}` : pick('Open', 'Abiertas', 'Aperte')}
              </span>
              <span className="text-[10px] text-[#22C55E] block font-semibold mt-0.5">
                {pick('Q1 2027 Priority', 'Prioridad Q1 2027', 'Priorità Q1 2027')}
              </span>
            </div>
          </div>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/[0.08] text-xs">
          <div className="flex items-center gap-2 text-[#E5E5E0]">
            <CheckCircle2 className="h-4 w-4 text-[#22C55E] shrink-0" aria-hidden="true" />
            <span>
              {pick(
                'Forex & Gold Preview Active',
                'Vista previa Forex y Oro',
                'Anteprima Forex & Oro Attiva'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#E5E5E0]">
            <BookOpen className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
            <span>
              {pick(
                '10-Module Academy Included',
                'Academia de 10 Módulos',
                'Academy in 10 Moduli Inclusa'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#E5E5E0]">
            <TrendingUp className="h-4 w-4 text-[#59F6DB] shrink-0" aria-hidden="true" />
            <span>
              {pick(
                'Macro Calendar & Checklist',
                'Calendario Macro y Checklist',
                'Calendario Macro & Checklist'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#E5E5E0]">
            <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0" aria-hidden="true" />
            <span>
              {pick(
                'Reserved Launch Spot',
                'Plaza Reservada',
                'Posto Riservato al Lancio'
              )}
            </span>
          </div>
        </div>
      </div>

      {/* CLARITY ROADMAP: What Waitlist Unlocks vs What Account Unlocks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Waitlist Box */}
        <div className="obsidian-panel rounded-xl p-5 border border-white/[0.12] space-y-3 bg-[#080E1B]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-[#59F6DB]">
              <Rocket className="h-4 w-4 text-[#59F6DB]" />
              <span>
                {pick(
                  'What Early Access Unlocks:',
                  'Qué desbloquea el acceso anticipado:',
                  "Cosa Sblocca la Lista d'Attesa:"
                )}
              </span>
            </div>
            <span className="text-[#59F6DB] text-[10px] font-mono uppercase tracking-wider">
              {pick('Free', 'Gratis', 'Gratuito')}
            </span>
          </div>
          <ul className="space-y-2 text-xs text-[#A3B4CD]">
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
              <span>
                <strong>{pick('Immediate preview:', 'Vista previa inmediata:', 'Anteprima immediata:')}</strong>{' '}
                {pick(
                  'charts and technical analysis on active categories (Forex & Gold XAUUSD).',
                  'gráficos y análisis técnico en categorías activas (Forex y Oro XAUUSD).',
                  'grafici e analisi sulle categorie attive (Forex ed Oro XAUUSD).'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
              <span>
                <strong>{pick('Full Academy curriculum:', 'Programa Academy completo:', 'Programma Academy completo:')}</strong>{' '}
                {pick(
                  'all 10 modules (zero to advanced), interactive labs, practical lessons, and quizzes.',
                  'los 10 módulos (de cero a avanzado), laboratorios interactivos, lecciones y cuestionarios.',
                  'accesso a tutti i 10 moduli (da zero a esperto), laboratori interattivi, lezioni pratiche e quiz.'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
              <span>
                <strong>{pick('Q1 2027 launch priority:', 'Prioridad lanzamiento Q1 2027:', 'Priorità Lancio Q1 2027:')}</strong>{' '}
                {pick(
                  'early access to every tool as new modules roll out.',
                  'acceso anticipado a todas las herramientas en el lanzamiento.',
                  'accesso anticipato al rilascio di tutti gli strumenti.'
                )}
              </span>
            </li>
          </ul>
        </div>

        {/* Account Box */}
        <div className="obsidian-panel rounded-xl p-5 border border-white/[0.12] space-y-3 bg-[#080E1B]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold text-[#F1F6FF]">
              <Star className="h-4 w-4 text-[#59F6DB]" />
              <span>
                {pick(
                  'What Your Google Account Unlocks:',
                  'Qué desbloquea tu cuenta Google:',
                  "Cosa Sblocca l'Account Registrato:"
                )}
              </span>
            </div>
            <span className="text-[#57EDC4] text-[10px] font-mono uppercase tracking-wider">
              Google Auth
            </span>
          </div>
          <ul className="space-y-2 text-xs text-[#A3B4CD]">
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
              <span>
                <strong>{pick('Cloud Sync:', 'Guardado en la nube:', 'Salvataggio Cloud Permanente:')}</strong>{' '}
                {pick(
                  'keep your personal strategies, credits, and progress safe across devices.',
                  'guarda tus estrategias, créditos y progreso en todos tus dispositivos.',
                  'conserva le tue strategie personali sul database sicuro Firestore.'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
              <span>
                <strong>{pick('Synced Trading Journal:', 'Journal sincronizado:', 'Trading Journal Sincronizzato:')}</strong>{' '}
                {pick(
                  'track trades, pips, win rate, and R:R everywhere.',
                  'registra operaciones, pips, win rate y R:R desde cualquier dispositivo.',
                  'traccia operazioni, pips, Win Rate e R:R su tutti i tuoi dispositivi.'
                )}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
              <span>
                <strong>{pick('Demo Community & Referral:', 'Comunidad Demo y Referidos:', 'Community Demo & Punteggio:')}</strong>{' '}
                {pick(
                  'join the trader board, share setups, and earn Crown Credits.',
                  'participa en la comunidad demo, comparte ideas y gana Crown Credits.',
                  'partecipa alla classifica dei trader e condividi i tuoi setup.'
                )}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Honest Quantitative Engine Callout */}
      <div
        data-tour-id="tour-bot-status-card"
        className="obsidian-panel rounded-xl p-5 border border-white/[0.12] bg-gradient-to-r from-[#59F6DB]/10 via-[#080E1B] to-[#080E1B] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#59F6DB]/20 border border-[#59F6DB]/40 text-[#59F6DB] shrink-0">
            <Cpu className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#59F6DB]">
              {pick(
                'In Development: Educational Multi-Bot System & Future Access Rules',
                'En Desarrollo: Sistema Multi-Bot Educativo y Futuras Reglas de Acceso',
                'In Sviluppo: Sistema Multi-Bot Didattico & Regole di Accesso Future'
              )}
            </h3>
            <p className="text-xs text-[#A3B4CD] leading-relaxed max-w-2xl">
              {pick(
                'The multi-agent lab (12 specialized bots + Coordinator) is currently in internal development and demo testing. Any future access will require strict daily risk limits, manual approval, and purely educational goals—no profit promises or financial advice.',
                'El laboratorio multi-agente (12 bots especializados + Coordinador) está en desarrollo y pruebas internas en cuentas Demo. Cualquier acceso futuro tendrá límites estrictos de riesgo, aprobación manual y fines puramente educativos.',
                'Il laboratorio multi-agente (12 bot specializzati + Coordinatore) è attualmente in fase di sviluppo e test interni su conti Demo. Qualsiasi futuro accesso sarà subordinato a limiti rigidi di rischio giornaliero, approvazione manuale e finalità puramente formative, senza promesse di rendimento né consulenza finanziaria.'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* TOOL PREVIEW SHOWCASE WITH REAL VISUAL UI PREVIEWS */}
      <div className="obsidian-panel rounded-xl p-5 sm:p-7 border border-white/[0.08] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#59F6DB]" />
            <h3 className="text-base font-bold text-[#F1F6FF]">
              {pick(
                'Visual Preview of APM Trading Lab Tools',
                'Vista Previa Visual de las Herramientas de APM',
                'Anteprima Visiva degli Strumenti di APM Trading Lab'
              )}
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#59F6DB]">
            {pick(
              'Real Interface · Educational Use',
              'Interfaz Real · Fines Educativos',
              'Interfaccia Reale · Scopo Didattico'
            )}
          </span>
        </div>

        {/* Realistic Visual Interface Previews (3 Interactive Mockup Cards) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Preview 1: XAUUSD Chart & Levels */}
          <div className="p-4 rounded-xl bg-[#060B15] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono font-bold text-[#59F6DB]">
                {pick(
                  'XAUUSD · 4H (Educational)',
                  'XAUUSD · 4H (Educativo)',
                  'XAUUSD · 4H (Didattico)'
                )}
              </span>
              <span className="text-[#57EDC4] font-mono text-[10px]">
                R:R 1:2.4
              </span>
            </div>
            <svg
              viewBox="0 0 260 110"
              className="w-full h-auto rounded-lg bg-[#07080D] border border-white/5"
              role="img"
              aria-label={pick('XAUUSD chart preview', 'Vista previa gráfico XAUUSD', 'Anteprima grafico XAUUSD')}
            >
              <line x1="8" y1="22" x2="252" y2="22" stroke="#22C55E" strokeDasharray="3 3" strokeOpacity="0.7" />
              <text x="12" y="18" fill="#57EDC4" fontSize="8" fontFamily="JetBrains Mono, monospace">TP 2736.00</text>
              <line x1="8" y1="88" x2="252" y2="88" stroke="#EF4444" strokeDasharray="3 3" strokeOpacity="0.7" />
              <text x="12" y="99" fill="#FF8AA3" fontSize="8" fontFamily="JetBrains Mono, monospace">SL 2658.00</text>
              <path d="M 12 80 Q 100 66, 248 34" fill="none" stroke="#59F6DB" strokeWidth="1.4" />
              {[
                { x: 26, o: 76, c: 68, h: 65, l: 80, bull: true },
                { x: 52, o: 68, c: 73, h: 66, l: 78, bull: false },
                { x: 78, o: 73, c: 61, h: 58, l: 75, bull: true },
                { x: 104, o: 61, c: 54, h: 50, l: 64, bull: true },
                { x: 130, o: 54, c: 60, h: 52, l: 65, bull: false },
                { x: 156, o: 60, c: 48, h: 44, l: 62, bull: true },
                { x: 182, o: 48, c: 41, h: 37, l: 52, bull: true },
                { x: 208, o: 41, c: 34, h: 29, l: 44, bull: true },
              ].map((c, idx) => (
                <g key={idx}>
                  <line x1={c.x} y1={c.h} x2={c.x} y2={c.l} stroke={c.bull ? '#22C55E' : '#EF4444'} strokeWidth="1.5" />
                  <rect
                    x={c.x - 5}
                    y={Math.min(c.o, c.c)}
                    width="10"
                    height={Math.max(3, Math.abs(c.c - c.o))}
                    rx="1"
                    fill={c.bull ? '#22C55E' : '#EF4444'}
                  />
                </g>
              ))}
            </svg>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#59F6DB]">
                <Activity className="h-3.5 w-3.5 text-[#59F6DB]" />
                <span>
                  {pick(
                    'Charts & Technical Scanner',
                    'Gráficos y Escáner Técnico',
                    'Grafici & Scanner Tecnico'
                  )}
                </span>
              </div>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {pick(
                  'Candlesticks, EMA 20/50, VWAP, RSI(14), invalidation levels, and targets to study markets without noise.',
                  'Velas japonesas, EMA 20/50, VWAP, RSI(14) y niveles de invalidación y objetivo para estudiar sin ruido.',
                  'Candele giapponesi, EMA 20/50, VWAP, RSI(14) e livelli di invalidazione e target per studiare il mercato senza rumore.'
                )}
              </p>
            </div>
          </div>

          {/* Preview 2: 1% Risk Calculator */}
          <div className="p-4 rounded-xl bg-[#060B15] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono font-bold text-[#59F6DB]">
                {pick('1% Risk Calculator', 'Calculadora Riesgo 1%', 'Calcolatore Rischio 1%')}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#59F6DB]/15 text-[#59F6DB] font-mono text-[10px]">
                {pick('Micro-Lots', 'Micro-Lotes', 'Micro-Lotti')}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#07080D] border border-white/5 space-y-2 text-[11px] font-mono">
              <div className="flex justify-between text-[#A3B4CD]">
                <span>{pick('Study Capital:', 'Capital de Estudio:', 'Capitale Studio:')}</span>
                <span className="text-[#F1F6FF] font-bold">1,000.00 €</span>
              </div>
              <div className="flex justify-between text-[#A3B4CD]">
                <span>{pick('Max Risk (1%):', 'Riesgo Máx (1%):', 'Rischio Max (1%):')}</span>
                <span className="text-[#FF8AA3] font-bold">-10.00 €</span>
              </div>
              <div className="flex justify-between text-[#A3B4CD]">
                <span>Stop Loss (EUR/USD):</span>
                <span className="text-[#F1F6FF]">20 pips</span>
              </div>
              <div className="pt-1.5 border-t border-white/[0.08] flex justify-between items-center">
                <span className="text-[#59F6DB]">
                  {pick('Suggested Size:', 'Tamaño Sugerido:', 'Taglia Consigliata:')}
                </span>
                <span className="px-2 py-0.5 rounded bg-[#59F6DB]/20 text-[#59F6DB] font-bold">
                  {pick('0.05 Lots', '0.05 Lotes', '0.05 Lotti')}
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#59F6DB]">
                <Calculator className="h-3.5 w-3.5 text-[#59F6DB]" />
                <span>
                  {pick(
                    'Mathematical Position Sizing',
                    'Position Sizing Matemático',
                    'Position Sizing Matematico'
                  )}
                </span>
              </div>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {pick(
                  'Set balance, risk percentage, and Stop Loss to calculate exact micro-lots and protect your account from drawdowns.',
                  'Configura capital, riesgo porcentual y Stop Loss para calcular al instante los micro-lotes exactos.',
                  'Imposta capitale, rischio percentuale e Stop Loss: calcola subito i micro-lotti esatti per proteggere il conto dai drawdown.'
                )}
              </p>
            </div>
          </div>

          {/* Preview 3: Trading Journal & P&L Calendar */}
          <div className="p-4 rounded-xl bg-[#060B15] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono font-bold text-[#59F6DB]">
                {pick('Journal & Discipline', 'Journal y Disciplina', 'Journal & Disciplina')}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#22C55E]/15 text-[#57EDC4] font-mono text-[10px]">
                Checklist 7/7
              </span>
            </div>
            <div className="p-3 rounded-lg bg-[#07080D] border border-white/5 space-y-2 text-[11px] font-mono">
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="p-1.5 rounded bg-[#060B15] border border-[#22C55E]/30">
                  <span className="text-[9px] text-[#A3B4CD] block">
                    {pick('Mon 14', 'Lun 14', 'Lun 14')}
                  </span>
                  <span className="text-[#57EDC4] font-bold">+1.8R</span>
                </div>
                <div className="p-1.5 rounded bg-[#060B15] border border-[#EF4444]/30">
                  <span className="text-[9px] text-[#A3B4CD] block">
                    {pick('Tue 15', 'Mar 15', 'Mar 15')}
                  </span>
                  <span className="text-[#FF8AA3] font-bold">-1.0R</span>
                </div>
                <div className="p-1.5 rounded bg-[#060B15] border border-[#22C55E]/30">
                  <span className="text-[9px] text-[#A3B4CD] block">
                    {pick('Wed 16', 'Mié 16', 'Mer 16')}
                  </span>
                  <span className="text-[#57EDC4] font-bold">+2.2R</span>
                </div>
              </div>
              <div className="pt-1.5 border-t border-white/[0.08] flex justify-between text-[#A3B4CD]">
                <span>{pick('Mindset:', 'Estado Emocional:', 'Stato Emotivo:')}</span>
                <span className="text-[#57EDC4] font-semibold">
                  {pick('Disciplined', 'Disciplinado', 'Disciplinato')}
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#59F6DB]">
                <BookMarked className="h-3.5 w-3.5 text-[#59F6DB]" />
                <span>
                  {pick(
                    'Journal & Pre-Trade Checklist',
                    'Diario y Checklist Pre-Trade',
                    'Diario & Checklist Pre-Trade'
                  )}
                </span>
              </div>
              <p className="text-xs text-[#A3B4CD] leading-relaxed">
                {pick(
                  'Log entries, mindset, and actual R:R with a monthly calendar and a pre-trade checklist connected to the Academy.',
                  'Registra entradas, emociones y R:R real con calendario mensual y verificación vinculada a la Academy.',
                  'Registra ingressi, emotività e R:R effettivo con calendario mensile e verifica pre-operazione collegata all’Academy.'
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* PUBLIC ACADEMY CURRICULUM PREVIEW DIRECTLY ON HOMEPAGE */}
      <div className="obsidian-panel rounded-xl p-5 sm:p-7 border border-white/[0.12] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#59F6DB]">
              <BookOpen className="h-4 w-4" />
              <span>
                {pick(
                  'Full Academy Curriculum (10 Modules · 30 Lessons)',
                  'Programa Academy Completo (10 Módulos · 30 Lecciones)',
                  'Programma Academy Completo (10 Moduli · 30 Lezioni)'
                )}
              </span>
            </div>
            <h3 className="text-lg font-bold text-[#F1F6FF]">
              {pick(
                'What You Will Learn Step by Step in APM Trading Lab',
                'Qué Aprenderás Paso a Paso en APM Trading Lab',
                'Cosa Imparerai Passo Dopo Passo in APM Trading Lab'
              )}
            </h3>
            <p className="text-xs text-[#A3B4CD] max-w-2xl">
              {pick(
                'A structured path for beginners: every module includes numerical Forex & Gold (XAUUSD) examples, visual diagrams, quizzes, and direct links to platform tools.',
                'Un recorrido práctico para principiantes: cada módulo incluye ejemplos de Forex y Oro (XAUUSD), esquemas visuales, cuestionarios y enlace directo a las herramientas.',
                'Percorso pratico e guidato per principianti: ogni modulo include esempi numerici su Forex e Oro (XAUUSD), schemi visivi, quiz di verifica e collegamento diretto agli strumenti della piattaforma.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToSection('academy')}
            className="min-h-[42px] px-4 py-2 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4" />
            <span>
              {pick('Open Academy →', 'Abrir Academy →', 'Apri Academy Pubblica →')}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ACADEMY_CURRICULUM.map((mod) => (
            <div
              key={mod.id}
              className="p-4 rounded-xl bg-[#060B15] border border-white/[0.08] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-bold text-[#59F6DB]">
                  {tAcademyModuleBadge(mod, lang)}
                </span>
                <div className="flex items-center gap-2 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-[#59F6DB]/15 text-[#59F6DB]">
                    {tAcademyLevel(mod.level, lang)}
                  </span>
                  <span className="text-[#A3B4CD]">{mod.durationMinutes} min</span>
                </div>
              </div>
              <h4 className="text-sm font-bold text-[#F1F6FF]">
                {tAcademyModuleTitle(mod, lang)}
              </h4>
              <ul className="space-y-1 text-[11px] text-[#A3B4CD]">
                {mod.lessons.map((les) => (
                  <li key={les.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      {mod.order}.{les.order} {tAcademyLessonTitle(les, lang)}
                    </span>
                    <span className="font-mono text-[10px] text-[#59F6DB] shrink-0">
                      {les.durationMinutes}m
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {ticket ? (
        /* Confirmed Ticket Card */
        <div className="obsidian-panel rounded-xl p-6 sm:p-8 space-y-6 border border-[#22C55E]/40 bg-gradient-to-b from-[#0C0D12] to-[#060A14]">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-[#22C55E]/20 border border-[#22C55E]/40 text-[#57EDC4]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <span className="text-xs font-semibold text-[#57EDC4]">
                  {pick(
                    'Early Access Confirmed',
                    'Registro Confirmado con Éxito',
                    'Iscrizione Confermata con Successo'
                  )}
                </span>
                <h3 className="text-xl font-bold text-[#F1F6FF]">
                  {pick(
                    `Welcome to Early Access, ${ticket.name}!`,
                    `¡Bienvenido al Acceso Anticipado, ${ticket.name}!`,
                    `Benvenuto nell'Anteprima, ${ticket.name}!`
                  )}
                </h3>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-[#A3B4CD] block font-mono">
                {pick('Queue Position', 'Posición en Cola', 'Posizione in Coda')}
              </span>
              <span className="text-2xl font-mono font-black text-[#59F6DB]">
                #{ticket.queueNumber}
              </span>
            </div>
          </div>

          <div className="space-y-3 text-xs text-[#A3B4CD]">
            <p className="leading-relaxed">
              {isEn ? (
                <>
                  Your pass <strong className="text-[#59F6DB]">#{ticket.queueNumber}</strong> is saved and active right now on this device. You unlocked immediate access to the Academy (30 lessons, interactive labs, and quizzes) and the Forex &amp; Gold (XAUUSD) chart preview.
                </>
              ) : isEs ? (
                <>
                  Tu pase <strong className="text-[#59F6DB]">#{ticket.queueNumber}</strong> está guardado y activo en este dispositivo. Has desbloqueado la Academy completa (30 lecciones, laboratorios y cuestionarios) y la vista previa de Forex y Oro (XAUUSD).
                </>
              ) : (
                <>
                  Il tuo pass <strong className="text-[#59F6DB]">#{ticket.queueNumber}</strong> è salvato e attivo subito su questo dispositivo. Hai sbloccato l'accesso immediato all'Academy completa (30 lezioni, laboratori interattivi e quiz) e all'anteprima dei grafici Forex e Oro (XAUUSD).
                </>
              )}
            </p>
            <div className="p-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] text-xs space-y-2">
              <span className="text-[#59F6DB] font-semibold block">
                {pick(
                  'Saved Registration & Notifications:',
                  'Registro Guardado y Notificaciones:',
                  'Registrazione Salvata & Stato Notifiche:'
                )}
              </span>
              <p className="text-[#A3B4CD] leading-relaxed">
                {isEn ? (
                  <>
                    Registered email: <strong className="text-[#F1F6FF]">{ticket.email}</strong> (invite code: <span className="font-mono text-[#59F6DB]">{ticket.referralCode}</span>). Confirmation is instant on this page (no automated email is sent immediately): we will notify you ahead of the Q1 2027 launch. For GDPR requests write to{' '}
                    <a href="mailto:support@apmtradinglab.com" className="text-[#59F6DB] underline">
                      support@apmtradinglab.com
                    </a>.
                  </>
                ) : isEs ? (
                  <>
                    Email registrado: <strong className="text-[#F1F6FF]">{ticket.email}</strong> (código de invitación: <span className="font-mono text-[#59F6DB]">{ticket.referralCode}</span>). La confirmación es inmediata en esta página: te avisaremos en el lanzamiento Q1 2027. Para solicitudes GDPR escribe a{' '}
                    <a href="mailto:support@apmtradinglab.com" className="text-[#59F6DB] underline">
                      support@apmtradinglab.com
                    </a>.
                  </>
                ) : (
                  <>
                    Email registrata in lista d'attesa: <strong className="text-[#F1F6FF]">{ticket.email}</strong> (codice invito: <span className="font-mono text-[#59F6DB]">{ticket.referralCode}</span>). La conferma del posto è immediata in questa pagina (nessuna email automatica immediata): ti contatteremo all'apertura del lancio Q1 2027. Per richieste o cancellazione GDPR scrivi a{' '}
                    <a href="mailto:support@apmtradinglab.com" className="text-[#59F6DB] underline">
                      support@apmtradinglab.com
                    </a>.
                  </>
                )}
              </p>
            </div>

            <ReferralInviteCard
              referralCode={
                authUser ? buildUserReferralCode(authUser.uid) : ticket.referralCode
              }
              userUid={authUser?.uid ?? null}
              referredByCode={activeIncomingRef}
              lang={lang}
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateToSection('academy')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl gold-metallic-btn text-xs font-bold inline-flex items-center gap-2"
            >
              <BookOpen className="h-4 w-4" />
              <span>
                {pick(
                  'Start Academy Now',
                  'Empezar Academy Ahora',
                  "Inizia l'Academy Subito"
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateToSection('analisi')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#060B15] border border-white/[0.12] text-xs font-semibold text-[#F1F6FF] hover:bg-[#59F6DB]/15 transition-all inline-flex items-center gap-2"
            >
              <Activity className="h-4 w-4 text-[#59F6DB]" />
              <span>
                {pick(
                  'Open Forex & Gold Charts',
                  'Abrir Gráficos Forex y Oro',
                  'Apri Grafici Forex & Oro'
                )}
              </span>
            </button>
          </div>
        </div>
      ) : (
        /* Sign Up Form */
        <div className="obsidian-panel rounded-xl p-6 sm:p-8 space-y-6 border border-white/[0.12]">
          {activeIncomingRef && (
            <div className="px-4 py-2.5 rounded-lg bg-[#59F6DB]/12 border border-[#59F6DB]/35 flex flex-wrap items-center justify-between gap-2 text-xs text-[#59F6DB]">
              <span>
                {pick(
                  'Active invite · Joining with referral code',
                  'Invitación activa · Accediendo con el código',
                  'Invito attivo · Stai accedendo tramite il codice referral'
                )}{' '}
                <strong className="font-mono">{activeIncomingRef}</strong>
              </span>
              <span className="text-[11px] text-emerald-400 font-medium">
                {pick(
                  'Linked automatically',
                  'Vinculado automáticamente',
                  'Collegato automaticamente'
                )}
              </span>
            </div>
          )}
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#59F6DB]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {pick(
                  'Official Early Access Form',
                  'Formulario Oficial de Acceso Anticipado',
                  'Modulo di Registrazione Ufficiale'
                )}
              </span>
            </div>
            <h3 className="text-xl font-bold text-[#F1F6FF]">
              {pick(
                'Reserve Your Spot & Unlock the Preview Immediately',
                'Completa el Formulario y Desbloquea la Vista Previa',
                "Compila il Modulo e Sblocca l'Anteprima Immediatamente"
              )}
            </h3>
            <p className="text-xs text-[#A3B4CD]">
              {pick(
                'No payment or banking details required. Free signup for educational access and simulation tools.',
                'No se requieren datos bancarios ni de pago. Registro gratuito para formación y herramientas demo.',
                'Nessun dato di pagamento o bancario richiesto. Iscrizione gratuita per accedere alla formazione e agli strumenti di simulazione.'
              )}
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#FF8AA3] text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#E5E5E0]">
                  {pick('Full Name *', 'Nombre y Apellido *', 'Nome e Cognome *')}
                </label>
                <input
                  type="text"
                  required
                  placeholder={pick('e.g. Alex Smith', 'Ej. Carlos López', 'Es. Marco Rossi')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] focus:border-[#59F6DB] text-xs text-[#F1F6FF] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#E5E5E0]">
                  {pick('Email Address *', 'Correo Electrónico *', 'Indirizzo Email *')}
                </label>
                <input
                  type="email"
                  required
                  placeholder={pick('your.email@domain.com', 'tu.email@dominio.com', 'tua.email@dominio.com')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] focus:border-[#59F6DB] text-xs text-[#F1F6FF] outline-none"
                />
              </div>
            </div>

            {/* Category Multi-Selector with Status Labels */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-[#E5E5E0] block">
                {pick(
                  'Market Categories of Interest (Forex & Metals are live in preview) *',
                  'Categorías de Mercado de Interés (Forex y Metales activos en vista previa) *',
                  'Categorie di Mercato di Interesse (Forex e Metalli già attivi in anteprima) *'
                )}
              </label>
              <div className="flex flex-wrap gap-2">
                {ALL_MARKET_CLASSES.map((cat) => {
                  const selected = selectedCategories.includes(cat);
                  const isNowActive = cat === 'Forex' || cat === 'Metalli' || launchConfig.fullLaunch;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      aria-pressed={selected}
                      className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                        selected
                          ? 'gold-metallic-btn border-[#59F6DB]'
                          : 'bg-[#060B15] border-white/[0.08] text-[#E5E5E0] hover:border-[#59F6DB]/60'
                      }`}
                    >
                      {selected ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : null}
                      <span>{tMarket(cat, lang)}</span>
                      {isNowActive ? (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#22C55E]/20 text-[#22C55E] font-mono">
                          {pick('Active', 'Activo', 'Attivo')}
                        </span>
                      ) : (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-[#A3B4CD] font-mono inline-flex items-center gap-1">
                          <Lock className="h-2.5 w-2.5" />
                          <span>Q1 2027</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#E5E5E0]">
                {pick(
                  'Current Experience Level',
                  'Nivel de Experiencia Actual',
                  'Livello di Esperienza Attuale'
                )}
              </label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] text-xs text-[#F1F6FF] outline-none"
              >
                {EXPERIENCE_CHOICES.map((exp) => (
                  <option key={exp} value={exp}>
                    {tExperience(exp, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#E5E5E0]">
                {pick(
                  'What would you like to learn most? (Optional)',
                  '¿Qué te gustaría aprender primero? (Opcional)',
                  'Cosa vorresti imparare o approfondire di più? (Opzionale)'
                )}
              </label>
              <textarea
                rows={2}
                placeholder={pick(
                  'e.g. Gold (XAUUSD) structure, Stop Loss sizing, emotional discipline...',
                  'Ej. Estructura en Oro (XAUUSD), cálculo Stop Loss, disciplina emocional...',
                  'Es. Scalping su Oro (XAUUSD), calcolo Stop Loss, gestione emotiva...'
                )}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={300}
                className="w-full p-3 rounded-xl bg-[#060B15] border border-white/[0.08] focus:border-[#59F6DB] text-xs text-[#F1F6FF] outline-none resize-none"
              />
            </div>

            {/* PRIVACY CONSENT CHECKBOX (opens Privacy GDPR tab directly) */}
            <div className="p-3.5 rounded-xl bg-[#060B15] border border-white/[0.08] space-y-2">
              <label className="flex items-start gap-3 cursor-pointer text-xs text-[#A3B4CD] select-none">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#59F6DB] shrink-0"
                />
                <span className="leading-relaxed">
                  {pick(
                    'I have read the ',
                    'Declaro haber leído la ',
                    'Dichiaro di aver letto la '
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      if (onOpenPrivacyPolicy) {
                        onOpenPrivacyPolicy();
                      } else {
                        onNavigateToSection('legale');
                      }
                    }}
                    className="text-[#59F6DB] underline font-semibold hover:text-white"
                  >
                    Privacy Policy (GDPR)
                  </button>{' '}
                  {pick(
                    'and consent to processing my personal data to manage early access and Q1 2027 launch updates for APM Trading Lab. No banking data, no spam, deletion anytime via support@apmtradinglab.com.',
                    'y acepto el tratamiento de mis datos personales para gestionar el acceso anticipado y las actualizaciones del lanzamiento Q1 2027 de APM Trading Lab. Sin datos bancarios ni spam; baja en support@apmtradinglab.com.',
                    "e acconsento al trattamento dei dati personali per la gestione della lista d'attesa e per gli aggiornamenti sul lancio ufficiale Q1 2027 di APM Trading Lab. Nessun dato bancario, nessun spam, cancellazione esercitabile in qualsiasi momento scrivendo a support@apmtradinglab.com."
                  )}
                </span>
              </label>

              <p className="text-[11px] text-[#A3B4CD] pl-7 leading-relaxed">
                {pick(
                  '* What happens right after clicking: we reserve your queue spot (#N) and immediately unlock the full Academy preview and Forex/Gold charts in this session. No automated email is sent right away—your email is only used for the Q1 2027 launch notice.',
                  '* Qué ocurre al pulsar: reservamos tu puesto (#N) y desbloqueamos al instante la vista previa de la Academy y gráficos Forex/Oro. No se envía ningún correo automático inmediato: solo te escribiremos para el aviso de lanzamiento Q1 2027.',
                  "* Cosa succede subito dopo il clic: registriamo il tuo posto in coda (#N) e sblocchiamo immediatamente in questa sessione l'anteprima Academy completa e i grafici Forex/Oro. Non viene inviata un'email automatica immediata: useremo il tuo indirizzo solo per l'avviso di lancio Q1 2027."
                )}
              </p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl gold-metallic-btn text-sm font-bold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
              >
                {loading ? (
                  <span>
                    {pick('Submitting...', 'Registrando...', 'Registrazione in corso...')}
                  </span>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {pick(
                        'Join Early Access & Unlock Preview Now',
                        'Unirme y Desbloquear Vista Previa Ahora',
                        "Registrati in Lista e Sblocca l'Anteprima Subito"
                      )}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-white/[0.08]">
            <ReferralInviteCard
              referralCode={resolveActiveReferralCode({ userUid: authUser?.uid })}
              userUid={authUser?.uid ?? null}
              referredByCode={activeIncomingRef}
              lang={lang}
              compact
              onSignInToTrack={
                !authUser ? () => onNavigateToSection('account') : undefined
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};
