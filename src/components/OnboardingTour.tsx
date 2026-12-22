import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import type { AppLanguage, AppSection } from '../types/trading';

export interface TourStep {
  id: string;
  targetSelectors: string[];
  requiredSection?: AppSection;
  title: string;
  description: string;
}

const TOUR_STEPS_IT: TourStep[] = [
  {
    id: 'welcome',
    targetSelectors: ['[data-tour-id="tour-brand"]'],
    title: 'Benvenuto su APM Trading Lab',
    description:
      'Questa guida interattiva completa ti accompagna passo dopo passo tra tutte le funzioni della piattaforma. Tutti i prezzi, i grafici e le analisi si basano su dati reali TradingView in tempo reale. Nessun fondo viene mai gestito o trattenuto dal sito.',
  },
  {
    id: 'search',
    targetSelectors: ['[data-tour-id="tour-search"]', '[data-tour-id="tour-brand"]'],
    title: 'Ricerca Rapida su 98 Mercati Live',
    description:
      'Clicca la lente di ricerca per passare in un attimo a Forex, Oro (XAUUSD), Argento, Indici, Materie Prime, Crypto o Azioni, controllando subito prezzo live, variazione giornaliera e bias tecnico.',
  },
  {
    id: 'dashboard',
    targetSelectors: [
      '[data-tour-id="tour-dashboard-mode"]',
      '[data-tour-id="tour-nav-dashboard"]',
      '[data-tour-id="tour-mobile-dashboard"]',
    ],
    requiredSection: 'dashboard',
    title: 'Dashboard Multi-Conto Demo & Live',
    description:
      'Separa i tuoi conti Demo e Live (ad esempio FP Trading), filtra la vista in un clic tra Tutti, Demo o Live e tieni sempre sotto controllo equity, drawdown massimo, tasso di vittoria e performance.',
  },
  {
    id: 'calendar-targets',
    targetSelectors: [
      '[data-tour-id="tour-dashboard-calendar"]',
      '[data-tour-id="tour-dashboard-targets"]',
      '[data-tour-id="tour-nav-dashboard"]',
    ],
    requiredSection: 'dashboard',
    title: 'Calendario P&L & Obiettivi Mensili',
    description:
      'Monitora giorno per giorno profitti e perdite nel calendario mensile, imposta target realistici e verifica subito se stai rispettando le regole di gestione del rischio.',
  },
  {
    id: 'markets',
    targetSelectors: [
      '[data-tour-id="tour-nav-analisi"]',
      '[data-tour-id="tour-mobile-analisi"]',
    ],
    title: 'Grafici TradingView & Scanner Tecnico',
    description:
      'Apri i grafici ufficiali TradingView in diretta con indicatori integrati e usa lo Scanner multi-timeframe per filtrare i setup migliori con punteggio di confluenza chiaro.',
  },
  {
    id: 'calculator',
    targetSelectors: [
      '[data-tour-id="tour-nav-calcolatore"]',
      '[data-tour-id="tour-mobile-calcolatore"]',
    ],
    title: 'Calcolatore Lotti & Rischio/Rendimento',
    description:
      'Prima di ogni operazione inserisci capitale, percentuale di rischio e distanza dello Stop Loss: il calcolatore ti mostra subito lotti esatti, rischio in euro e rapporto R:R.',
  },
  {
    id: 'bot-preview',
    targetSelectors: [
      '[data-tour-id="tour-nav-bot_preview"]',
      '[data-tour-id="tour-mobile-bot_preview"]',
    ],
    title: 'Anteprima Bot APM dal Vivo (Demo)',
    description:
      'Osserva in diretta il motore del Bot APM operare con capitale virtuale dimostrativo su quotazioni reali TradingView, completo di curva equity, posizioni aperte, registro decisioni e journal. Il download del Bot MT5 è momentaneamente bloccato in attesa del rilascio ufficiale.',
  },
  {
    id: 'workspace-tools',
    targetSelectors: ['[data-tour-id="tour-more-menu"]', '[data-tour-id="tour-mobile-more"]'],
    title: 'Strategie, Backtest, Journal & Academy',
    description:
      'Dal menu ⋮ trovi gli strumenti avanzati: Costruttore di Strategie, Simulatore Backtest e Bar Replay, Trading Journal completo e l’Academy formativa con laboratori interattivi e diploma finale.',
  },
  {
    id: 'broker-fp',
    targetSelectors: ['[data-tour-id="tour-more-menu"]', '[data-tour-id="tour-mobile-more"]'],
    title: 'Broker Partner PU Prime (Iscrizione)',
    description:
      'Nella sezione Broker trovi il link affiliato PU Prime (affid MTQ3MTI3NA== · PU Prime LLC, St. Vincent, reg. 271 LLC 2020; possibile markup IB fino a 2 pip). Registrazione sempre facoltativa e nessun deposito minimo richiesto dal sito.',
  },
  {
    id: 'social-signals',
    targetSelectors: ['[data-tour-id="tour-social-bar"]'],
    title: 'Sala Segnali Ufficiale MIDAS MARKET',
    description:
      'Quando ti senti pronto dopo studio e pratica demo, accedi alla sala privata MIDAS MARKET tramite il Bot Telegram ufficiale e seguici su Instagram, TikTok, X e YouTube come @apmtradinglab.',
  },
  {
    id: 'feedback-box',
    targetSelectors: ['[data-tour-id="tour-feedback-box"]', '[data-tour-id="tour-footer-guide"]'],
    title: 'Valuta il Sito & Proponi le Tue Idee',
    description:
      'Vuoi suggerire nuove funzioni o darci un feedback costruttivo? Usa il box in fondo a ogni pagina (oppure dal menu ⋮) per lasciare da 1 a 5 stelle e inviare le tue idee direttamente al team.',
  },
  {
    id: 'account-replay',
    targetSelectors: ['[data-tour-id="tour-footer-guide"]', '[data-tour-id="tour-more-menu"]'],
    title: 'Account Google, Lingua & Guida Sempre Disponibile',
    description:
      'Accedi con Google dal menu ⋮ per salvare conti, journal e progressi nel cloud e cambiare lingua tra IT, EN ed ES. Inizia sempre in Demo e riapri questa guida in qualsiasi momento dal footer.',
  },
];

const TOUR_STEPS_EN: TourStep[] = [
  {
    id: 'welcome',
    targetSelectors: ['[data-tour-id="tour-brand"]'],
    title: 'Welcome to APM Trading Lab',
    description:
      'This complete interactive guide walks you through every area of the platform. All quotes, charts, and scans run on real-time TradingView market data. The platform never holds or manages your funds.',
  },
  {
    id: 'search',
    targetSelectors: ['[data-tour-id="tour-search"]', '[data-tour-id="tour-brand"]'],
    title: 'Quick Search Across 98 Live Markets',
    description:
      'Use the search icon to jump directly to Forex, Gold (XAUUSD), Silver, Indices, Commodities, Crypto, or Stocks with live price, daily change, and technical bias.',
  },
  {
    id: 'dashboard',
    targetSelectors: [
      '[data-tour-id="tour-dashboard-mode"]',
      '[data-tour-id="tour-nav-dashboard"]',
      '[data-tour-id="tour-mobile-dashboard"]',
    ],
    requiredSection: 'dashboard',
    title: 'Multi-Account Demo & Live Dashboard',
    description:
      'Keep Demo and Live accounts separate (such as FP Trading), switch views in one click between All, Demo, or Live, and track equity, drawdown, and win rate cleanly.',
  },
  {
    id: 'calendar-targets',
    targetSelectors: [
      '[data-tour-id="tour-dashboard-calendar"]',
      '[data-tour-id="tour-dashboard-targets"]',
      '[data-tour-id="tour-nav-dashboard"]',
    ],
    requiredSection: 'dashboard',
    title: 'P&L Calendar & Monthly Targets',
    description:
      'Review daily profits and losses on the monthly calendar, set realistic goals, and check whether your risk discipline stays on track.',
  },
  {
    id: 'markets',
    targetSelectors: [
      '[data-tour-id="tour-nav-analisi"]',
      '[data-tour-id="tour-mobile-analisi"]',
    ],
    title: 'TradingView Charts & Live Scanner',
    description:
      'Open official real-time TradingView charts with technical indicators and use the multi-timeframe Scanner to spot clean confluence setups.',
  },
  {
    id: 'calculator',
    targetSelectors: [
      '[data-tour-id="tour-nav-calcolatore"]',
      '[data-tour-id="tour-mobile-calcolatore"]',
    ],
    title: 'Position Size & R:R Calculator',
    description:
      'Enter your balance, risk percentage, and Stop Loss distance before every trade to calculate exact lot sizes, euro risk, and Risk/Reward ratio.',
  },
  {
    id: 'bot-preview',
    targetSelectors: [
      '[data-tour-id="tour-nav-bot_preview"]',
      '[data-tour-id="tour-mobile-bot_preview"]',
    ],
    title: 'APM Bot Demo Preview (Paper)',
    description:
      'Watch the APM Bot engine operate in read-only paper demo mode with virtual capital on market data, including equity curve, open positions, decision logs, and trade journal. The downloadable MT5 Bot is temporarily locked awaiting public release.',
  },
  {
    id: 'workspace-tools',
    targetSelectors: ['[data-tour-id="tour-more-menu"]', '[data-tour-id="tour-mobile-more"]'],
    title: 'Strategies, Backtest, Journal & Academy',
    description:
      'Open the ⋮ menu for Strategy Builder, Backtest & Bar Replay Simulator, full Trading Journal, and the educational Academy with interactive labs and certificate.',
  },
  {
    id: 'broker-fp',
    targetSelectors: ['[data-tour-id="tour-more-menu"]', '[data-tour-id="tour-mobile-more"]'],
    title: 'Official PU Prime Broker Registration',
    description:
      'In the Broker section you will find the optional PU Prime IB affiliate link (affid MTQ3MTI3NA== · PU Prime LLC, St. Vincent, reg. 271 LLC 2020; up to 2-pip IB markup may apply). No minimum deposit is required by APM Trading Lab.',
  },
  {
    id: 'social-signals',
    targetSelectors: ['[data-tour-id="tour-social-bar"]'],
    title: 'Official MIDAS MARKET Signal Room',
    description:
      'Once you feel ready after free study and demo practice, request access to the private MIDAS MARKET room via the official Telegram Bot and follow @apmtradinglab on Instagram, TikTok, X, and YouTube.',
  },
  {
    id: 'feedback-box',
    targetSelectors: ['[data-tour-id="tour-feedback-box"]', '[data-tour-id="tour-footer-guide"]'],
    title: 'Rate the Site & Share Your Ideas',
    description:
      'Have feature requests or constructive feedback? Use the footer rating box (or the ⋮ menu) to leave 1 to 5 stars and send ideas directly to the team.',
  },
  {
    id: 'account-replay',
    targetSelectors: ['[data-tour-id="tour-footer-guide"]', '[data-tour-id="tour-more-menu"]'],
    title: 'Google Account, Language & Replay Guide',
    description:
      'Sign in with Google from the ⋮ menu to sync accounts, journal, and progress across devices, and switch between IT, EN, and ES. Always practice in Demo first and replay this guide anytime from the footer.',
  },
];

const TOUR_STEPS_ES: TourStep[] = [
  {
    id: 'welcome',
    targetSelectors: ['[data-tour-id="tour-brand"]'],
    title: 'Bienvenido a APM Trading Lab',
    description:
      'Esta guía interactiva completa te acompaña paso a paso por todas las herramientas de la plataforma. Todos los precios, gráficos y análisis usan datos reales de TradingView en tiempo real. El sitio nunca gestiona ni retiene tus fondos.',
  },
  {
    id: 'search',
    targetSelectors: ['[data-tour-id="tour-search"]', '[data-tour-id="tour-brand"]'],
    title: 'Búsqueda Rápida en 98 Mercados Live',
    description:
      'Pulsa la lupa para saltar al instante a Forex, Oro (XAUUSD), Plata, Índices, Materias Primas, Cripto o Acciones con precio en vivo, variación diaria y sesgo técnico.',
  },
  {
    id: 'dashboard',
    targetSelectors: [
      '[data-tour-id="tour-dashboard-mode"]',
      '[data-tour-id="tour-nav-dashboard"]',
      '[data-tour-id="tour-mobile-dashboard"]',
    ],
    requiredSection: 'dashboard',
    title: 'Panel Multi-Cuenta Demo y Live',
    description:
      'Separa cuentas Demo y Live (ej. FP Trading), cambia entre Todas, Demo o Live en un clic y controla tu equity, drawdown máximo y tasa de acierto.',
  },
  {
    id: 'calendar-targets',
    targetSelectors: [
      '[data-tour-id="tour-dashboard-calendar"]',
      '[data-tour-id="tour-dashboard-targets"]',
      '[data-tour-id="tour-nav-dashboard"]',
    ],
    requiredSection: 'dashboard',
    title: 'Calendario P&L y Metas Mensuales',
    description:
      'Revisa tus resultados diarios en el calendario mensual, define metas realistas y verifica que respetas tus reglas de riesgo.',
  },
  {
    id: 'markets',
    targetSelectors: [
      '[data-tour-id="tour-nav-analisi"]',
      '[data-tour-id="tour-mobile-analisi"]',
    ],
    title: 'Gráficos TradingView y Escáner Live',
    description:
      'Abre gráficos oficiales de TradingView en directo con indicadores y usa el Escáner multi-temporalidad para detectar confluencias claras.',
  },
  {
    id: 'calculator',
    targetSelectors: [
      '[data-tour-id="tour-nav-calcolatore"]',
      '[data-tour-id="tour-mobile-calcolatore"]',
    ],
    title: 'Calculadora de Lotes y R:R',
    description:
      'Antes de cada operación, introduce capital, porcentaje de riesgo y Stop Loss para obtener el lotaje exacto, el riesgo en euros y el ratio R:R.',
  },
  {
    id: 'bot-preview',
    targetSelectors: [
      '[data-tour-id="tour-nav-bot_preview"]',
      '[data-tour-id="tour-mobile-bot_preview"]',
    ],
    title: 'Vista Previa del Bot APM en Vivo (Demo)',
    description:
      'Observa el motor del Bot APM operar en directo con capital virtual demo sobre precios reales de TradingView, con curva de equity, posiciones abiertas y journal completo. La descarga del Bot MT5 está bloqueada temporalmente.',
  },
  {
    id: 'workspace-tools',
    targetSelectors: ['[data-tour-id="tour-more-menu"]', '[data-tour-id="tour-mobile-more"]'],
    title: 'Estrategias, Backtest, Journal y Academia',
    description:
      'En el menú ⋮ encontrarás el Constructor de Estrategias, Simulador Backtest y Bar Replay, Trading Journal completo y la Academia con laboratorios interactivos y diploma.',
  },
  {
    id: 'broker-fp',
    targetSelectors: ['[data-tour-id="tour-more-menu"]', '[data-tour-id="tour-mobile-more"]'],
    title: 'Registro Broker Oficial PU Prime',
    description:
      'En la sección Broker tienes el enlace afiliado opcional de PU Prime (affid MTQ3MTI3NA== · PU Prime LLC, San Vicente, reg. 271 LLC 2020; posible markup IB hasta 2 pips). Sin depósito mínimo exigido por APM Trading Lab.',
  },
  {
    id: 'social-signals',
    targetSelectors: ['[data-tour-id="tour-social-bar"]'],
    title: 'Sala de Señales Oficial MIDAS MARKET',
    description:
      'Cuando estés listo tras estudiar y practicar en demo, solicita acceso a la sala privada MIDAS MARKET mediante el Bot oficial de Telegram y sigue a @apmtradinglab en Instagram, TikTok, X y YouTube.',
  },
  {
    id: 'feedback-box',
    targetSelectors: ['[data-tour-id="tour-feedback-box"]', '[data-tour-id="tour-footer-guide"]'],
    title: 'Valora el Sitio y Envía Tus Ideas',
    description:
      '¿Qué te gustaría ver mejorado? Usa el recuadro al pie de la página (o el menú ⋮) para dejar de 1 a 5 estrellas y enviar sugerencias constructivas al equipo.',
  },
  {
    id: 'account-replay',
    targetSelectors: ['[data-tour-id="tour-footer-guide"]', '[data-tour-id="tour-more-menu"]'],
    title: 'Cuenta Google, Idioma y Repetir Guía',
    description:
      'Inicia sesión con Google desde el menú ⋮ para sincronizar tus datos en la nube y cambiar de idioma (IT/EN/ES). Empieza siempre en Demo y repite esta guía cuando quieras desde el pie de página.',
  },
];

interface OnboardingTourProps {
  isOpen: boolean;
  lang: AppLanguage;
  activeSection?: AppSection;
  onNavigateToSection?: (section: AppSection) => void;
  onClose: (markDone: boolean) => void;
}

interface SpotlightRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function findFirstVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const candidate = document.querySelector(sel) as HTMLElement | null;
    if (candidate) {
      const rect = candidate.getBoundingClientRect();
      if (rect.width > 4 && rect.height > 4) {
        return candidate;
      }
    }
  }
  return null;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  isOpen,
  lang,
  activeSection,
  onNavigateToSection,
  onClose,
}) => {
  const steps =
    lang === 'en' ? TOUR_STEPS_EN : lang === 'es' ? TOUR_STEPS_ES : TOUR_STEPS_IT;
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));
  const [bubbleHeight, setBubbleHeight] = useState(230);
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const maskId = useId();

  const currentStep = steps[stepIndex] ?? steps[0];

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // If a step highlights a specific section (e.g. dashboard) and we are elsewhere, switch smoothly
  useEffect(() => {
    if (!isOpen || !currentStep.requiredSection || !onNavigateToSection) return;
    if (activeSection && activeSection !== currentStep.requiredSection) {
      onNavigateToSection(currentStep.requiredSection);
    }
  }, [isOpen, currentStep.requiredSection, activeSection, onNavigateToSection]);

  const measureRectOnly = useCallback(() => {
    if (!isOpen || typeof window === 'undefined') return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const foundEl = findFirstVisibleTarget(currentStep.targetSelectors);
    if (!foundEl) {
      setTargetRect(null);
      return;
    }

    const updated = foundEl.getBoundingClientRect();
    const pad = 6;
    const isVisibleInViewport =
      updated.bottom > 0 &&
      updated.top < window.innerHeight &&
      updated.right > 0 &&
      updated.left < window.innerWidth;

    if (!isVisibleInViewport) {
      setTargetRect(null);
      return;
    }

    setTargetRect({
      left: Math.max(4, updated.left - pad),
      top: Math.max(4, updated.top - pad),
      width: Math.min(window.innerWidth - 8, updated.width + pad * 2),
      height: Math.min(window.innerHeight - 8, updated.height + pad * 2),
    });
  }, [isOpen, currentStep]);

  // Scroll target into view ONLY when entering a step (never inside passive scroll listener)
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const alignAndMeasure = () => {
      const foundEl = findFirstVisibleTarget(currentStep.targetSelectors);
      if (foundEl) {
        const r = foundEl.getBoundingClientRect();
        const mobileBottomGuard = window.innerWidth < 1024 ? 88 : 24;
        const topGuard = 72;
        if (r.top < topGuard || r.bottom > window.innerHeight - mobileBottomGuard) {
          foundEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
      measureRectOnly();
    };

    alignAndMeasure();
    const t1 = window.setTimeout(measureRectOnly, 160);
    const t2 = window.setTimeout(measureRectOnly, 420);

    window.addEventListener('resize', measureRectOnly);
    window.addEventListener('scroll', measureRectOnly, { passive: true, capture: true });
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measureRectOnly);
      window.removeEventListener('scroll', measureRectOnly, true);
    };
  }, [isOpen, stepIndex, activeSection, currentStep, measureRectOnly]);

  // Measure actual bubble height so positioning never clips buttons off-screen
  useLayoutEffect(() => {
    if (!isOpen || !bubbleRef.current) return;
    const el = bubbleRef.current;
    const updateHeight = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 80) setBubbleHeight(Math.ceil(h));
    };
    updateHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(updateHeight);
    obs.observe(el);
    return () => obs.disconnect();
  }, [isOpen, stepIndex, lang]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose(true);
      } else if (e.key === 'ArrowRight') {
        if (stepIndex < steps.length - 1) setStepIndex((i) => i + 1);
        else onClose(true);
      } else if (e.key === 'ArrowLeft') {
        if (stepIndex > 0) setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stepIndex, steps.length, onClose]);

  if (!isOpen) return null;

  const isMobile = viewport.width < 1024;
  const bubbleWidth = Math.min(372, viewport.width - 24);
  const topSafeInset = 14;
  const bottomSafeInset = isMobile ? 80 : 16;
  const maxBubbleTop = Math.max(topSafeInset, viewport.height - bubbleHeight - bottomSafeInset);

  let bubbleLeft = Math.max(12, Math.round((viewport.width - bubbleWidth) / 2));
  let bubbleTop = Math.min(
    maxBubbleTop,
    Math.max(topSafeInset, Math.round((viewport.height - bubbleHeight) / 2))
  );
  let arrowSide: 'top' | 'bottom' | 'none' = 'none';
  let arrowOffsetX = bubbleWidth / 2;

  if (targetRect) {
    const targetCenterX = targetRect.left + targetRect.width / 2;
    const spaceBelow = viewport.height - bottomSafeInset - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top - topSafeInset;

    bubbleLeft = Math.max(
      12,
      Math.min(viewport.width - bubbleWidth - 12, targetCenterX - bubbleWidth / 2)
    );
    arrowOffsetX = Math.max(24, Math.min(bubbleWidth - 24, targetCenterX - bubbleLeft));

    if (spaceBelow >= bubbleHeight + 16) {
      bubbleTop = Math.min(maxBubbleTop, targetRect.top + targetRect.height + 14);
      arrowSide = 'top';
    } else if (spaceAbove >= bubbleHeight + 16) {
      bubbleTop = Math.max(topSafeInset, targetRect.top - bubbleHeight - 14);
      arrowSide = 'bottom';
    } else {
      // If target is very tall or screen is compact, keep bubble safely inside viewport
      bubbleTop = spaceBelow >= spaceAbove ? maxBubbleTop : topSafeInset;
      arrowSide = 'none';
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80]"
      role="dialog"
      aria-modal="true"
      aria-label={
        lang === 'en' ? 'Interactive Guide' : lang === 'es' ? 'Guía interactiva' : 'Guida interattiva'
      }
    >
      {/* Dimmed Backdrop with SVG Cutout Spotlight */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        width={viewport.width}
        height={viewport.height}
        onClick={() => onClose(true)}
      >
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={targetRect.left}
                y={targetRect.top}
                width={targetRect.width}
                height={targetRect.height}
                rx={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(5, 5, 7, 0.78)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Gold Highlight Ring */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-xl border-2 border-[#59F6DB] shadow-[0_0_0_4px_rgba(212,175,55,0.22),0_0_28px_rgba(212,175,55,0.42)] transition-all duration-200"
          style={{
            left: targetRect.left,
            top: targetRect.top,
            width: targetRect.width,
            height: targetRect.height,
          }}
        />
      )}

      {/* Speech Bubble Card */}
      <div
        ref={bubbleRef}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: bubbleLeft,
          top: bubbleTop,
          width: bubbleWidth,
        }}
        className="fixed z-[85] rounded-2xl bg-[#0B0C10] border border-[#59F6DB]/65 shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-4 sm:p-5 text-[#F1F6FF] transition-all duration-200"
      >
        {arrowSide === 'top' && (
          <div
            aria-hidden="true"
            style={{ left: arrowOffsetX - 8 }}
            className="absolute -top-2 w-4 h-4 rotate-45 bg-[#0B0C10] border-l border-t border-[#59F6DB]/65"
          />
        )}
        {arrowSide === 'bottom' && (
          <div
            aria-hidden="true"
            style={{ left: arrowOffsetX - 8 }}
            className="absolute -bottom-2 w-4 h-4 rotate-45 bg-[#0B0C10] border-r border-b border-[#59F6DB]/65"
          />
        )}

        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-bold text-[#59F6DB]">
            <Compass className="h-3.5 w-3.5 text-[#59F6DB] shrink-0" aria-hidden="true" />
            <span>
              {stepIndex + 1} / {steps.length}
            </span>
          </span>
          <button
            type="button"
            onClick={() => onClose(true)}
            aria-label={
              lang === 'en' ? 'Close guide' : lang === 'es' ? 'Cerrar guía' : 'Chiudi guida'
            }
            className="min-h-[32px] min-w-[32px] rounded-lg flex items-center justify-center text-[#8EA2BF] hover:text-[#F1F6FF] hover:bg-white/10 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h3 className="text-sm sm:text-base font-bold text-[#F1F6FF] leading-snug mb-1.5">
          {currentStep.title}
        </h3>
        <p className="text-xs text-[#D5D3CB] leading-relaxed mb-4">
          {currentStep.description}
        </p>

        {/* Progress Bar + Clickable Step Dots */}
        <div className="mb-3.5 space-y-2">
          <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#59F6DB] to-[#59F6DB] transition-all duration-300"
              style={{ width: `${Math.round(((stepIndex + 1) / steps.length) * 100)}%` }}
            />
          </div>
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="tablist"
            aria-label="Passaggi guida"
          >
            {steps.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={idx === stepIndex}
                aria-label={`Step ${idx + 1}: ${st.title}`}
                onClick={() => setStepIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex
                    ? 'w-5 bg-[#59F6DB]'
                    : idx < stepIndex
                      ? 'w-2 bg-[#59F6DB]/70 hover:bg-[#59F6DB]'
                      : 'w-2 bg-white/15 hover:bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onClose(true)}
            className="text-[11px] font-medium text-[#8EA2BF] hover:text-[#F1F6FF] underline underline-offset-4 py-1.5 px-1"
          >
            {lang === 'en' ? 'Skip guide' : lang === 'es' ? 'Omitir guía' : 'Salta guida'}
          </button>

          <div className="flex items-center gap-2">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#060A14] border border-[#59F6DB]/30 hover:border-[#59F6DB] text-xs font-medium text-[#E5E5E0] inline-flex items-center gap-1"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'en' ? 'Back' : lang === 'es' ? 'Atrás' : 'Indietro'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (stepIndex < steps.length - 1) {
                  setStepIndex((i) => i + 1);
                } else {
                  onClose(true);
                }
              }}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg gold-metallic-btn text-xs font-bold inline-flex items-center gap-1"
            >
              <span>
                {stepIndex < steps.length - 1
                  ? lang === 'en'
                    ? 'Next'
                    : lang === 'es'
                      ? 'Siguiente'
                      : 'Avanti'
                  : lang === 'en'
                    ? 'Start'
                    : lang === 'es'
                      ? 'Empezar'
                      : 'Inizia'}
              </span>
              {stepIndex < steps.length - 1 && (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
