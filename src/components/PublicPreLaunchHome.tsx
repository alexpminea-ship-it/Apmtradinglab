import React from 'react';
import {
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Crown,
  Gift,
  GraduationCap,
  Map,
  Share2,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import heroCandlesImg from '../assets/images/hero_3d_candles_1797959548566.jpg';
import type { AppLanguage, AppSection } from '../types/trading';
import type { GuestIncentiveState, GuestMilestoneId } from '../utils/signupIncentive';
import { InteractiveRetentionLab } from './InteractiveRetentionLab';
import {
  formatChristmasCountdownLabel,
  getChristmasCountdown,
  isChristmasPromoActive,
} from '../utils/christmasPromo';

interface PublicPreLaunchHomeProps {
  lang: AppLanguage;
  incomingReferralCode: string | null;
  guestIncentive: GuestIncentiveState;
  onStartGoogleLogin: (trigger: string) => void;
  onNavigateToSection: (section: AppSection) => void;
  onMilestoneComplete: (milestone: GuestMilestoneId) => void;
  onEngaged: () => void;
  onOpenChristmasGift?: () => void;
}

export const PublicPreLaunchHome: React.FC<PublicPreLaunchHomeProps> = ({
  lang,
  incomingReferralCode,
  guestIncentive,
  onStartGoogleLogin,
  onNavigateToSection,
  onMilestoneComplete,
  onEngaged,
  onOpenChristmasGift,
}) => {
  const isIt = lang === 'it';
  const isEs = lang === 'es';
  const completedCount = guestIncentive.completedMilestones.length;
  const credits = guestIncentive.guestCrownCredits;
  const christmasActive = isChristmasPromoActive();
  const christmasCountdown = christmasActive
    ? formatChristmasCountdownLabel(getChristmasCountdown(), lang)
    : '';

  const paths: Array<{
    id: string;
    section: AppSection;
    icon: React.ComponentType<{ className?: string }>;
    accentClass: string;
    iconWrapClass: string;
    title: string;
    desc: string;
    cta: string;
  }> = [
    {
      id: 'academy',
      section: 'academy',
      icon: GraduationCap,
      accentClass: 'text-[#59F6DB]',
      iconWrapClass: 'bg-[#59F6DB]/10 border-[#59F6DB]/30 text-[#59F6DB]',
      title: isIt ? 'Academy gratuita' : isEs ? 'Academia gratis' : 'Academy',
      desc: isIt
        ? '10 moduli e 30 lezioni reali con quiz, checklist e ripresa automatica dei progressi.'
        : isEs
          ? '10 módulos y 30 lecciones reales con quizzes, checklist y progreso guardado.'
          : '10 real modules / 30 lessons with quizzes, checklists and saved progress.',
      cta: isIt ? 'Apri Academy' : isEs ? 'Abrir Academia' : 'Open Academy',
    },
    {
      id: 'tools',
      section: 'calcolatore',
      icon: Calculator,
      accentClass: 'text-[#388AF8]',
      iconWrapClass: 'bg-[#388AF8]/12 border-[#388AF8]/30 text-[#388AF8]',
      title: isIt ? 'Strumenti gratuiti' : isEs ? 'Herramientas gratis' : 'Tools',
      desc: isIt
        ? 'Position sizing, rischio %, rapporto R:R, drawdown, Monte Carlo e Strategy Builder.'
        : isEs
          ? 'Position sizing, riesgo %, relación R:R, drawdown, Monte Carlo y Strategy Builder.'
          : 'Position sizing, risk %, R:R, drawdown, Monte Carlo and Strategy Builder.',
      cta: isIt ? 'Apri strumenti' : isEs ? 'Abrir herramientas' : 'Open tools',
    },
    {
      id: 'bot',
      section: 'bot_preview',
      icon: Bot,
      accentClass: 'text-[#8154FF]',
      iconWrapClass: 'bg-[#8154FF]/12 border-[#8154FF]/35 text-[#8154FF]',
      title: 'Bot Demo',
      desc: isIt
        ? 'Paper trading in sola lettura con capitale virtuale, prezzi reali e journal trasparente.'
        : isEs
          ? 'Paper trading de solo lectura con capital virtual, precios reales y diario transparente.'
          : 'Read-only paper trading with virtual funds, real prices and transparent journal.',
      cta: isIt ? 'Guarda Bot Demo' : isEs ? 'Ver Bot Demo' : 'View Bot Demo',
    },
    {
      id: 'roadmap',
      section: 'waitlist',
      icon: Map,
      accentClass: 'text-[#57EDC4]',
      iconWrapClass: 'bg-[#57EDC4]/10 border-[#57EDC4]/30 text-[#57EDC4]',
      title: isIt ? 'Roadmap & Crown Credits' : isEs ? 'Roadmap y Crown Credits' : 'Roadmap / Crown Credits',
      desc: isIt
        ? 'Accumula Crown Credits educativi e prepara il tuo link referral per sblocchi didattici.'
        : isEs
          ? 'Gana Crown Credits educativos y activa tu enlace de referido para desbloqueos.'
          : 'Earn educational Crown Credits and unlock rewards with your referral link.',
      cta: isIt ? 'Vedi roadmap' : isEs ? 'Ver roadmap' : 'View roadmap',
    },
  ];

  const roadmapSteps = [
    {
      key: 'lesson',
      label: isIt ? 'Lezione' : isEs ? 'Lección' : 'Lesson',
      done: guestIncentive.completedMilestones.includes('academy_lesson_1'),
      section: 'academy' as AppSection,
    },
    {
      key: 'quiz',
      label: 'Quiz',
      done: guestIncentive.completedMilestones.includes('market_quiz_done'),
      section: 'dashboard' as AppSection,
    },
    {
      key: 'calc',
      label: isIt ? 'Calcolatore' : isEs ? 'Calculadora' : 'Calculator',
      done:
        guestIncentive.completedMilestones.includes('calculator_done') ||
        guestIncentive.completedMilestones.includes('risk_simulator_done'),
      section: 'calcolatore' as AppSection,
    },
    {
      key: 'checklist',
      label: 'Checklist',
      done: guestIncentive.completedMilestones.includes('chart_setup_done'),
      section: 'dashboard' as AppSection,
    },
    {
      key: 'bot',
      label: 'Bot Demo',
      done: guestIncentive.visitedSections.includes('bot_preview'),
      section: 'bot_preview' as AppSection,
    },
    {
      key: 'referral',
      label: 'Referral',
      done: false,
      section: 'referral' as AppSection,
    },
  ];

  const faqs = isIt
    ? [
        {
          q: 'APM Trading Lab è gratuito in pre-lancio?',
          a: 'Sì. L’accesso Google gratuito sblocca Academy (10 moduli / 30 lezioni), calcolatori di rischio, Journal, Bot Demo e sistema referral educativo. Nessun abbonamento né carta richiesta.',
        },
        {
          q: 'Il Bot Demo usa soldi veri?',
          a: 'No. Il Bot Demo funziona esclusivamente in paper trading con capitale virtuale su quotazioni reali (fonte e orario indicati). Non gestisce fondi degli utenti.',
        },
        {
          q: 'Come funzionano i Crown Credits e il referral?',
          a: 'I Crown Credits si ottengono solo da azioni verificate (registrazione Google, prima tappa, ritorno, lezioni/quiz) e sbloccano esclusivamente contenuti educativi, badge e template demo. Zero premi in denaro o bonus deposito.',
        },
        {
          q: 'APM Trading Lab è un broker o offre consulenza finanziaria?',
          a: 'No. È una piattaforma educativa indipendente. Se decidi di usare il link affiliato PU Prime, il contratto è con PU Prime LLC (St. Vincent e Grenadine, reg. 271 LLC 2020), non autorizzata UE/CONSOB; può applicarsi un markup IB fino a 2 pip.',
        },
      ]
    : isEs
      ? [
          {
            q: '¿APM Trading Lab es gratis en pre-lanzamiento?',
            a: 'Sí. Iniciar sesión gratis con Google desbloquea la Academia (10 módulos / 30 lecciones), calculadoras de riesgo, Diario, Bot Demo y referidos educativos. Sin tarjeta ni suscripción.',
          },
          {
            q: '¿El Bot Demo usa dinero real?',
            a: 'No. El Bot Demo opera únicamente en paper trading con capital virtual sobre cotizaciones reales (fuente y hora indicadas). No custodia fondos.',
          },
          {
            q: '¿Cómo funcionan los Crown Credits y referidos?',
            a: 'Se otorgan solo por acciones verificadas (registro Google, primer paso, lecciones/quizzes) y desbloquean únicamente recompensas educativas, insignias y plantillas demo. Sin dinero en efectivo ni bonos de depósito.',
          },
          {
            q: '¿APM Trading Lab es un bróker o asesor financiero?',
            a: 'No. Es una plataforma educativa independiente. Si usas el enlace afiliado PU Prime, contratas con PU Prime LLC (San Vicente y las Granadinas, reg. 271 LLC 2020), no autorizada UE/CONSOB; puede aplicarse un markup IB hasta 2 pips.',
          },
        ]
      : [
          {
            q: 'Is APM Trading Lab free during pre-launch?',
            a: 'Yes. Free Google sign-in unlocks the full Academy (10 modules / 30 lessons), risk tools, Journal, Bot Demo and educational referral hub. No subscription or payment card required.',
          },
          {
            q: 'Does Bot Demo use real money?',
            a: 'No. Bot Demo runs strictly in paper-trading mode with virtual funds against real market quotes (source and timestamp shown). APM never holds user funds.',
          },
          {
            q: 'What can Crown Credits and referrals unlock?',
            a: 'Crown Credits are awarded only for verified actions (Google signup from invite, first step, returning next day, Academy/quizzes) and unlock educational perks only: badges, templates and early feature access. No cash payouts or deposit bonuses.',
          },
          {
            q: 'Is APM Trading Lab a broker or financial advisor?',
            a: 'No. It is an independent educational platform. If you choose to use the PU Prime affiliate link, you contract with PU Prime LLC (St. Vincent and the Grenadines, reg. 271 LLC 2020), not EU/CONSOB authorised, and an IB markup of up to 2 pips may apply.',
          },
        ];

  return (
    <div className="space-y-8 sm:space-y-12 min-w-0 max-w-full">
      {/* Warm Referral Landing Banner (only when ?ref=CODE is present) */}
      {incomingReferralCode && (
        <section
          aria-label="Referral invitation"
          className="rounded-2xl bg-[#0E1728] border border-[#59F6DB]/40 px-4 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
              <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isIt
                  ? `Invito da un membro · Codice ${incomingReferralCode}`
                  : isEs
                    ? `Invitación de miembro · Código ${incomingReferralCode}`
                    : `Member invite · Code ${incomingReferralCode}`}
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-display font-bold text-[#F1F6FF]">
              {isIt
                ? 'Benvenuto in APM Trading Lab — inizia dalla tappa da 60 secondi'
                : isEs
                  ? 'Bienvenido a APM Trading Lab — empieza el paso de 60 segundos'
                  : 'Welcome to APM Trading Lab — start the free 60-second step'}
            </h2>
            <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed">
              {isIt
                ? 'Accedi gratis con Google per salvare progressi, Crown Credits e il codice invito sul tuo account.'
                : isEs
                  ? 'Inicia sesión gratis con Google para guardar progreso, Crown Credits y tu código de invitación.'
                  : 'Sign in free with Google anytime to save progress, Crown Credits and keep your invite code attached.'}
            </p>
          </div>
          <a
            href="#first-step-60s"
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#59F6DB]/45 text-xs font-semibold text-[#59F6DB] hover:bg-[#59F6DB]/10 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>
              {isIt ? 'Vai al primo step' : isEs ? 'Ir al primer paso' : 'Start 60s step'}
            </span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </section>
      )}

      {/* 2-Column Midnight-Blue Hero with 3D Glowing Candlesticks */}
      <section className="relative rounded-[20px] bg-gradient-to-br from-[#0E1728] via-[#060B15] to-[#080E1B] border border-[#22314A] p-5 sm:p-8 lg:p-10 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 h-72 w-72 rounded-full bg-[#30F7D8]/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 h-64 w-64 rounded-full bg-[#8154FF]/14 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left column: Promise + CTAs */}
          <div className="lg:col-span-7 space-y-5 text-left">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-[#59F6DB]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isIt
                  ? 'PRE-LANCIO Q1 2027 · ACCESSO GRATUITO'
                  : isEs
                    ? 'PRE-LANZAMIENTO Q1 2027 · ACCESO GRATIS'
                    : 'PRE-LAUNCH Q1 2027 · FREE EARLY ACCESS'}
              </span>
            </div>

            <h1 className="text-[28px] sm:text-4xl lg:text-[42px] font-display font-bold text-[#F1F6FF] tracking-tight leading-[1.12] text-balance">
              {isIt
                ? 'APM completo in pre-lancio. Accedi gratis con Google per sbloccare Academy, strumenti, Bot Demo, Crown Credits e referral.'
                : isEs
                  ? 'APM completo en pre-lanzamiento. Entra gratis con Google para desbloquear Academia, herramientas, Bot Demo, Crown Credits y referidos.'
                  : 'APM complete in pre-launch. Sign in free with Google to unlock Academy, tools, Bot Demo, Crown Credits and referral.'}
            </h1>

            <p className="text-sm sm:text-[15px] text-[#A3B4CD] leading-relaxed max-w-xl">
              {isIt
                ? 'Inizia subito senza login dalla tappa guidata di 60 secondi. Quando vuoi, accedi gratis con Google per salvare progressi e sbloccare l’intera suite educativa.'
                : isEs
                  ? 'Empieza sin registro con el paso guiado de 60 segundos. Cuando quieras, entra gratis con Google para guardar tu progreso y abrir la suite completa.'
                  : 'Try the guided 60-second step first with no login required. Sign in free with Google anytime to save progress and unlock the full educational suite.'}
            </p>

            <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() => onStartGoogleLogin('public_hero_google')}
                className="gold-metallic-btn min-h-[48px] px-5 sm:px-6 py-3 rounded-xl text-[13px] sm:text-sm font-bold inline-flex items-center justify-center gap-2 text-center leading-snug"
              >
                <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {isIt
                    ? 'Continua con Google — sblocca APM completo'
                    : isEs
                      ? 'Continuar con Google — desbloquear APM'
                      : 'Continue with Google — unlock full APM'}
                </span>
              </button>

              <a
                href="#first-step-60s"
                className="desk-btn-ghost min-h-[48px] px-5 py-3 rounded-xl text-[13px] sm:text-sm font-semibold inline-flex items-center justify-center gap-2 text-center whitespace-nowrap"
              >
                <span>
                  {isIt
                    ? 'Inizia tappa gratuita 60s'
                    : isEs
                      ? 'Empezar paso gratis 60s'
                      : 'Start free 60-second step'}
                </span>
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </div>

            {completedCount > 0 && (
              <div className="pt-1 inline-flex items-center gap-2 text-xs font-mono text-[#59F6DB]">
                <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  {isIt
                    ? `Progressi ospite salvati: ${completedCount} ${completedCount === 1 ? 'tappa' : 'tappe'} · ${credits} Crown Credits`
                    : isEs
                      ? `Progreso local guardado: ${completedCount} ${completedCount === 1 ? 'paso' : 'pasos'} · ${credits} Crown Credits`
                      : `Guest progress saved: ${completedCount} ${completedCount === 1 ? 'step' : 'steps'} · ${credits} Crown Credits`}
                </span>
              </div>
            )}
          </div>

          {/* Right column: 3D Glowing Candlesticks Illustration */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden border border-[#22314A] bg-[#060A14] shadow-2xl">
              <img
                src={heroCandlesImg}
                alt={
                  isIt
                    ? 'Illustrazione 3D di candele di trading luminose turchesi e viola'
                    : isEs
                      ? 'Ilustración 3D de velas de trading luminosas turquesa y violeta'
                      : 'Glowing 3D turquoise and violet trading candlesticks illustration'
                }
                width={800}
                height={600}
                loading="eager"
                decoding="async"
                className="w-full h-auto aspect-[4/3] object-cover block"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060A14]/65 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>

        {/* 3-Item Trust Bar */}
        <div className="relative mt-7 pt-5 border-t border-[#22314A] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#A3B4CD]">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#57EDC4] shrink-0" aria-hidden="true" />
            <span>
              {isIt
                ? 'Zero abbonamenti · gratuito in pre-lancio'
                : isEs
                  ? 'Sin suscripciones · gratis en pre-lanzamiento'
                  : 'No paid plans · free in pre-launch'}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#388AF8] shrink-0" aria-hidden="true" />
            <span>
              {isIt
                ? 'Solo educativo & Bot Demo paper trading'
                : isEs
                  ? 'Solo educativo y Bot Demo paper trading'
                  : 'Educational & paper-trading Bot Demo only'}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 text-[#8154FF] shrink-0" aria-hidden="true" />
            <span>
              {isIt
                ? 'Nessuna promessa di guadagno o depositi'
                : isEs
                  ? 'Sin promesas de ganancias ni depósitos'
                  : 'No profit promises or required deposits'}
            </span>
          </div>
        </div>
      </section>

      {/* Seasonal Christmas Gift Card (auto-expires after Dec 31, 2026) */}
      {christmasActive && (
        <section
          aria-label={
            isIt
              ? 'Regalo di Natale APM'
              : isEs
                ? 'Regalo de Navidad APM'
                : 'APM Christmas Gift'
          }
          className="relative overflow-hidden rounded-2xl bg-[#0E1728] border border-[#59F6DB]/35"
        >
          <div
            aria-hidden="true"
            className="h-0.5 w-full bg-gradient-to-r from-[#8154FF] via-[#30F7D8] to-[#388AF8]"
          />
          <div className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-[#59F6DB]/12 border border-[#59F6DB]/35 flex items-center justify-center text-[#59F6DB] shrink-0">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#59F6DB]">
                  <span>
                    {isIt
                      ? 'Settimana di Natale'
                      : isEs
                        ? 'Semana de Navidad'
                        : 'Christmas Week'}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline text-[#A3B4CD]">·</span>
                  <span className="normal-case tracking-normal text-[#A3B4CD] whitespace-nowrap tabular-nums">
                    {christmasCountdown}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-display font-bold text-[#F1F6FF] leading-snug">
                  {isIt
                    ? 'Riscatta il tuo Regalo di Natale — Registrati gratis'
                    : isEs
                      ? 'Reclama tu Regalo de Navidad — Regístrate gratis'
                      : 'Claim your Christmas Gift — Register free'}
                </h2>
                <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed">
                  {isIt
                    ? 'Sblocca subito il Kit 7 Giorni di Disciplina, l’accesso completo Pre-Lancio Q1 2027 e il tuo link referral. Solo educativo, gratuito.'
                    : isEs
                      ? 'Desbloquea el Kit 7 Días de Disciplina, acceso completo Pre-Lanzamiento Q1 2027 y tu enlace de referido. Solo educativo, gratis.'
                      : 'Unlock the 7-Day Discipline Kit, full Q1 2027 pre-launch access, and your referral link. Educational only, free.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onOpenChristmasGift
                  ? onOpenChristmasGift()
                  : onStartGoogleLogin('christmas_gift_2026')
              }
              className="gold-metallic-btn min-h-[46px] w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isIt
                  ? 'Riscatta il regalo'
                  : isEs
                    ? 'Reclamar regalo'
                    : 'Claim your gift'}
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* 4 Clear Preview Paths Max */}
      <section aria-label={isIt ? 'Anteprima gratuita' : 'Free preview paths'} className="space-y-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
            {isIt ? '4 PERCORSI CHIARI' : isEs ? '4 CAMINOS CLAROS' : '4 SIMPLE PATHS'}
          </p>
          <h2 className="text-lg sm:text-2xl font-display font-bold text-[#F1F6FF] mt-0.5">
            {isIt ? 'Esplora la suite gratuita' : isEs ? 'Explora la suite gratuita' : 'Explore the free preview'}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {paths.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateToSection(item.section)}
                className="group apm-glass-card text-left p-5 flex flex-col justify-between gap-4 min-h-[164px]"
              >
                <div className="space-y-3">
                  <div
                    className={`h-10 w-10 rounded-xl border flex items-center justify-center ${item.iconWrapClass}`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-[15px] font-display font-bold text-[#F1F6FF] group-hover:text-[#59F6DB] transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#A3B4CD] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <span className={`inline-flex items-center gap-1 text-xs font-semibold ${item.accentClass}`}>
                  <span>{item.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 60-Second Guest First Step (No Login Required) */}
      <div id="first-step-60s" className="scroll-mt-24">
        <InteractiveRetentionLab
          lang={lang}
          isAuthenticated={false}
          onStartRegistration={onStartGoogleLogin}
          onNavigateToSection={onNavigateToSection}
          onEngaged={onEngaged}
          onMilestoneComplete={onMilestoneComplete}
        />
      </div>

      {/* Simple Step Roadmap */}
      <section className="rounded-2xl bg-[#0E1728] border border-[#22314A] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
              {isIt ? 'ROADMAP A TAPPE' : isEs ? 'RUTA POR ETAPAS' : 'STEP-BY-STEP ROADMAP'}
            </p>
            <h2 className="text-base sm:text-lg font-display font-bold text-[#F1F6FF]">
              {isIt
                ? 'Il tuo prossimo passo è sempre chiaro'
                : isEs
                  ? 'Tu siguiente paso siempre claro'
                  : 'Your next step is always clear'}
            </h2>
          </div>
          <span className="text-xs font-mono text-[#A3B4CD] tabular-nums">
            {isIt
              ? `${completedCount} completate · ${credits} Crown Credits`
              : isEs
                ? `${completedCount} completados · ${credits} Crown Credits`
                : `${completedCount} completed · ${credits} Crown Credits`}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {roadmapSteps.map((step, idx) => (
            <button
              key={step.key}
              type="button"
              onClick={() =>
                step.section === 'referral'
                  ? onStartGoogleLogin('roadmap_referral')
                  : onNavigateToSection(step.section)
              }
              className={`min-h-[58px] px-3 py-2.5 rounded-xl border text-left transition-colors ${
                step.done
                  ? 'bg-[#59F6DB]/12 border-[#59F6DB]/50 text-[#59F6DB]'
                  : 'bg-[#111E33] border-[#22314A] hover:border-[#59F6DB]/45 text-[#F1F6FF]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-mono text-[#A3B4CD] tabular-nums">0{idx + 1}</span>
                {step.done && <CheckCircle2 className="h-3.5 w-3.5 text-[#57EDC4]" aria-hidden="true" />}
              </div>
              <div className="text-xs font-semibold truncate mt-0.5">{step.label}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Referral & Crown Credits Teaser (Educational Rewards Only) */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0E1728] to-[#111E33] border border-[#22314A] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#8154FF]/15 border border-[#8154FF]/35 flex items-center justify-center text-[#8154FF] shrink-0">
            <Share2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">
              {isIt ? 'REFERRAL & CROWN CREDITS' : isEs ? 'REFERIDOS Y CROWN CREDITS' : 'REFERRAL & CROWN CREDITS'}
            </p>
            <h2 className="text-base sm:text-lg font-display font-bold text-[#F1F6FF]">
              {isIt
                ? 'Invita amici a studiare — livelli Bronze, Silver, Gold, King'
                : isEs
                  ? 'Invita amigos a estudiar — niveles Bronze, Silver, Gold, King'
                  : 'Invite friends to learn — Bronze, Silver, Gold & King tiers'}
            </h2>
            <p className="text-xs sm:text-sm text-[#A3B4CD] leading-relaxed">
              {isIt
                ? 'Premi esclusivamente educativi (badge, template demo, moduli extra, accesso anticipato). Zero contanti, zero bonus deposito.'
                : isEs
                  ? 'Recompensas únicamente educativas (insignias, plantillas demo, módulos extra). Sin efectivo ni bonos de depósito.'
                  : 'Educational perks only (badges, demo templates, extra guides, early access). Zero cash payouts or deposit bonuses.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStartGoogleLogin('referral_teaser')}
          className="desk-btn-ghost min-h-[44px] px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5"
        >
          <span>
            {isIt ? 'Sblocca il tuo link' : isEs ? 'Activar tu enlace' : 'Unlock your link'}
          </span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* Compact Accessible FAQ */}
      <section aria-label="FAQ" className="space-y-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#59F6DB]">FAQ</p>
          <h2 className="text-lg sm:text-xl font-display font-bold text-[#F1F6FF]">
            {isIt ? 'Domande frequenti' : isEs ? 'Preguntas frecuentes' : 'Frequently asked questions'}
          </h2>
        </div>

        <div className="space-y-2.5">
          {faqs.map((item, idx) => (
            <details
              key={idx}
              className="group rounded-2xl bg-[#0E1728] border border-[#22314A] open:border-[#59F6DB]/40 transition-colors"
            >
              <summary className="list-none cursor-pointer px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-3 text-sm font-semibold text-[#F1F6FF] select-none">
                <span>{item.q}</span>
                <ChevronDown
                  className="apm-faq-chevron h-4 w-4 text-[#A3B4CD] shrink-0 transition-transform duration-150"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-4 sm:px-5 pb-4 text-xs sm:text-sm text-[#A3B4CD] leading-relaxed border-t border-[#22314A]/60 pt-3">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
};
