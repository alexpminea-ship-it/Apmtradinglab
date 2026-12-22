import type { MarketAsset } from '../types/trading';

export type PromoLanguage = 'it' | 'en' | 'es';
export type PromoFormat = 'reel' | 'carousel' | 'post' | 'story';
export type PromoGoal = 'full_site' | 'telegram' | 'website' | 'fptrading' | 'instagram';
export type PromoThemeId =
  | 'editorial_gold'
  | 'signal_card'
  | 'market_terminal'
  | 'split_impact';
export type PromoReelDuration = 8 | 12 | 15;

export interface PromoSlide {
  slideNumber: number;
  kicker: string;
  heading: string;
  body: string;
}

export interface PromoReelBeat {
  startSec: number;
  endSec: number;
  secondRange: string;
  visualText: string;
  action: string;
  voiceover: string;
}

export interface PromoAssetContext {
  symbol: string;
  price: number;
  changePct: number;
  timeframe: string;
  isBullish: boolean;
  entry: number;
  stopLoss: number;
  takeProfit: number;
  rrStr: string;
}

export interface PromoDraft {
  id: string;
  createdAtIso: string;
  language: PromoLanguage;
  format: PromoFormat;
  promoGoal: PromoGoal;
  themeId: PromoThemeId;
  durationSec: PromoReelDuration;
  topic: string;
  assetSymbol: string;
  hook: string;
  subtitle: string;
  caption: string;
  pinnedComment: string;
  hashtags: string[];
  ctaText: string;
  pollQuestion: string;
  pollOptions: [string, string];
  disclaimer: string;
  audioNote: string;
  slides: PromoSlide[];
  reelBeats: PromoReelBeat[];
  aiPowered: boolean;
  platformPacks?: import('./reelBotAnalyzer').PlatformPacksMap;
  angleId?: PromoVideoAngle;
  tradeOutcome?: PromoTradeOutcome;
  hookTag?: string;
  mistakeLine?: string;
  proLine?: string;
  statBadge?: string;
}

export type PromoVideoAngle =
  | 'contrarian'
  | 'mistake_vs_pro'
  | 'math_shock'
  | 'live_setup'
  | 'checklist';

export type PromoTradeOutcome = 'tp_hit' | 'sl_hit' | 'setup_only';

export const PROMO_VIDEO_ANGLES: PromoVideoAngle[] = [
  'contrarian',
  'mistake_vs_pro',
  'math_shock',
  'live_setup',
  'checklist',
];

export const PROMO_ANGLE_LABELS: Record<PromoVideoAngle, Record<PromoLanguage, string>> = {
  contrarian: {
    it: 'Hook Stop-Scroll',
    en: 'Contrarian Hook',
    es: 'Gancho Contrario',
  },
  mistake_vs_pro: {
    it: 'Errore vs Metodo',
    en: 'Mistake vs Pro',
    es: 'Error vs Método',
  },
  math_shock: {
    it: 'Regola 1% & R:R',
    en: '1% Risk & R:R',
    es: 'Regla 1% y R:R',
  },
  live_setup: {
    it: 'Setup Live TV',
    en: 'Live TV Setup',
    es: 'Setup en Vivo',
  },
  checklist: {
    it: 'Checklist 3 Step',
    en: '3-Step Checklist',
    es: 'Checklist 3 Pasos',
  },
};

export function pickNextPromoAngle(current?: PromoVideoAngle): PromoVideoAngle {
  if (!current) return PROMO_VIDEO_ANGLES[0];
  const idx = PROMO_VIDEO_ANGLES.indexOf(current);
  if (idx < 0) return PROMO_VIDEO_ANGLES[0];
  return PROMO_VIDEO_ANGLES[(idx + 1) % PROMO_VIDEO_ANGLES.length];
}

export interface PromoPreset {
  id: string;
  label: Record<PromoLanguage, string>;
  goal: PromoGoal;
  format: PromoFormat;
  themeId: PromoThemeId;
  topic: Record<PromoLanguage, string>;
  preferredSymbol: string;
}

export const PROMO_FORMAT_DIMS: Record<
  PromoFormat,
  { width: number; height: number; exportVideoWidth?: number; exportVideoHeight?: number; ratioLabel: string }
> = {
  reel: {
    width: 1080,
    height: 1920,
    exportVideoWidth: 720,
    exportVideoHeight: 1280,
    ratioLabel: '9:16 Reel',
  },
  carousel: { width: 1080, height: 1350, ratioLabel: '4:5 Carosello' },
  post: { width: 1080, height: 1350, ratioLabel: '4:5 Post' },
  story: { width: 1080, height: 1920, ratioLabel: '9:16 Story' },
};

export const PROMO_THEME_META: Array<{
  id: PromoThemeId;
  label: Record<PromoLanguage, string>;
  desc: Record<PromoLanguage, string>;
  swatch: string;
}> = [
  {
    id: 'editorial_gold',
    label: { it: 'Ossidiana & Oro', en: 'Obsidian Gold', es: 'Obsidiana Oro' },
    desc: {
      it: 'Luxury scuro con luce radiale e linea sottile oro',
      en: 'Dark luxury layout with subtle brass frame',
      es: 'Estilo oscuro de lujo con línea dorada',
    },
    swatch: 'from-[#1F1A0B] via-[#090B10] to-[#050608]',
  },
  {
    id: 'signal_card',
    label: { it: 'Scheda Segnale Live', en: 'Live Signal Card', es: 'Tarjeta Señal Live' },
    desc: {
      it: 'Anteprima stile Telegram con Entry, SL, TP e R:R',
      en: 'Telegram-style card with Entry, SL, TP and R:R',
      es: 'Tarjeta estilo Telegram con Entry, SL, TP y R:R',
    },
    swatch: 'from-[#0D1E19] via-[#0A0F14] to-[#050608]',
  },
  {
    id: 'market_terminal',
    label: { it: 'Terminale Grafico', en: 'Chart Terminal', es: 'Terminal Gráfico' },
    desc: {
      it: 'Griglia trading e candele animate sul mercato reale',
      en: 'Trading grid with animated live candlesticks',
      es: 'Cuadrícula con velas animadas de mercado real',
    },
    swatch: 'from-[#111926] via-[#080C12] to-[#050608]',
  },
  {
    id: 'split_impact',
    label: { it: 'Copertina Impatto', en: 'Bold Editorial', es: 'Portada Impacto' },
    desc: {
      it: 'Fascia chiara ad alto contrasto ideale per fermare lo scroll',
      en: 'High-contrast header strip built to stop the scroll',
      es: 'Cabecera de alto contraste para detener el scroll',
    },
    swatch: 'from-[#D4AF37] via-[#1C180E] to-[#07080B]',
  },
];

export interface FullSiteFeaturePillar {
  id: string;
  num: string;
  title: Record<PromoLanguage, string>;
  shortDesc: Record<PromoLanguage, string>;
  tag: Record<PromoLanguage, string>;
}

/**
 * Complete catalog of EVERY real feature available inside APM Trading Lab,
 * used across full-site Reels, Carousels, Posts, Stories, and social copy kits.
 */
export const APM_FULL_SITE_FEATURES: FullSiteFeaturePillar[] = [
  {
    id: 'dashboard',
    num: '01',
    title: { it: 'Dashboard Multi-Conto', en: 'Multi-Account Dashboard', es: 'Dashboard Multicuenta' },
    shortDesc: {
      it: 'Switch Demo/Live, obiettivi mensili & controllo drawdown',
      en: 'Demo/Live switch, monthly targets & drawdown monitor',
      es: 'Cambio Demo/Live, metas mensuales y drawdown',
    },
    tag: { it: 'CONTI', en: 'DESK', es: 'CUENTAS' },
  },
  {
    id: 'charts_scanner',
    num: '02',
    title: { it: 'Grafici & Scanner Live', en: 'Live Charts & Scanner', es: 'Gráficos y Escáner Live' },
    shortDesc: {
      it: 'TradingView Live, confluenze multi-TF & sessioni Forex',
      en: 'TradingView Live feeds, confluences & market sessions',
      es: 'TradingView Live, confluencias y sesiones Forex',
    },
    tag: { it: 'MERCATI', en: 'MARKETS', es: 'MERCADOS' },
  },
  {
    id: 'journal',
    num: '03',
    title: { it: 'Trading Journal & P&L', en: 'Trading Journal & P&L', es: 'Diario y Calendario P&L' },
    shortDesc: {
      it: 'Calendario giornaliero, storico trade & metriche disciplina',
      en: 'Daily P&L calendar, trade log & discipline metrics',
      es: 'Calendario P&L, historial y métricas de disciplina',
    },
    tag: { it: 'JOURNAL', en: 'LOG', es: 'DIARIO' },
  },
  {
    id: 'risk_calc',
    num: '04',
    title: { it: 'Calcolatore R:R & 1%', en: '1% Risk & R:R Calculator', es: 'Calculadora R:R y 1%' },
    shortDesc: {
      it: 'Position size esatta, lotti & Checklist Pre-Trade 7 step',
      en: 'Exact lot sizing, risk cap & 7-step Pre-Trade Checklist',
      es: 'Lotaje exacto y Checklist Pre-Trade de 7 pasos',
    },
    tag: { it: 'RISCHIO', en: 'RISK', es: 'RIESGO' },
  },
  {
    id: 'strategy_builder',
    num: '05',
    title: { it: 'Strategy Builder & Backtest', en: 'Strategy Builder & Backtest', es: 'Strategy Builder y Test' },
    shortDesc: {
      it: 'Playbook operativi, replay barre & simulazioni storiche',
      en: 'Playbooks, bar replay & historical backtest simulator',
      es: 'Playbooks, replay de velas y simulador histórico',
    },
    tag: { it: 'STRATEGIE', en: 'PLAYBOOK', es: 'TEST' },
  },
  {
    id: 'academy',
    num: '06',
    title: { it: 'Academy, Quiz & Attestato', en: 'Academy, Quizzes & Cert', es: 'Academia y Certificado' },
    shortDesc: {
      it: 'Moduli didattici, laboratori interattivi & glossario',
      en: 'Structured modules, interactive labs & glossary',
      es: 'Módulos didácticos, laboratorios y glosario',
    },
    tag: { it: 'STUDIO', en: 'ACADEMY', es: 'ESTUDIO' },
  },
  {
    id: 'bot_telegram',
    num: '07',
    title: { it: 'Bot Demo & Sala Telegram', en: 'Demo Bot & Telegram Room', es: 'Bot Demo y Telegram' },
    shortDesc: {
      it: 'Anteprima paper trasparente con Journal & @apmtradinglab',
      en: 'Transparent paper bot journal & @apmtradinglab room',
      es: 'Bot paper transparente con Diario y @apmtradinglab',
    },
    tag: { it: 'BOT LIVE', en: 'BOT DEMO', es: 'BOT LIVE' },
  },
  {
    id: 'social_demo',
    num: '08',
    title: { it: 'Social Demo Community', en: 'Social Demo Community', es: 'Comunidad Social Demo' },
    shortDesc: {
      it: 'Confronto setup tra trader e classifica formativa',
      en: 'Share demo setups & learn alongside disciplined traders',
      es: 'Comparte setups demo y aprende en comunidad',
    },
    tag: { it: 'SOCIAL', en: 'COMMUNITY', es: 'SOCIAL' },
  },
  {
    id: 'crown_credits',
    num: '09',
    title: { it: 'Crown Credits & Premium', en: 'Crown Credits & Premium', es: 'Crown Credits y Premium' },
    shortDesc: {
      it: 'Livelli Bronze → King con sblocchi educativi, zero soldi',
      en: 'Bronze → King educational unlocks — zero cash or deposits',
      es: 'Niveles Bronze → King educativos, sin dinero ni depósitos',
    },
    tag: { it: 'REWARDS', en: 'CREDITS', es: 'PREMIOS' },
  },
  {
    id: 'waitlist_feedback',
    num: '10',
    title: { it: 'Waitlist & Box Idee', en: 'Waitlist & Ideas Box', es: 'Waitlist y Buzón Ideas' },
    shortDesc: {
      it: 'Pass accesso anticipato, partner FP Trading & feedback',
      en: 'Early-access pass, FP Trading info & direct feedback',
      es: 'Pase anticipado, info FP Trading y sugerencias',
    },
    tag: { it: 'LANCI', en: 'ACCESS', es: 'ACCESO' },
  },
];

export const FULL_SITE_TOPIC_DEFAULT: Record<PromoLanguage, string> = {
  it: 'Ecosistema completo APM Trading Lab: Dashboard Multi-Conto, Grafici & Scanner TradingView Live, Journal P&L, Calcolatore 1% & Checklist, Strategy Builder/Backtest, Academy & Quiz, Bot Demo & Sala Telegram, Social Demo, Crown Credits (Bronze→King) e Waitlist',
  en: 'Full APM Trading Lab ecosystem: Multi-Account Dashboard, Live TradingView Charts & Scanner, P&L Journal, 1% Risk Calculator & Checklist, Strategy Builder/Backtest, Academy & Quizzes, Demo Bot & Telegram Room, Social Demo, Crown Credits (Bronze→King) & Waitlist',
  es: 'Ecosistema completo APM Trading Lab: Dashboard Multicuenta, Gráficos y Escáner TradingView Live, Diario P&L, Calculadora 1% y Checklist, Strategy Builder/Backtest, Academia y Quiz, Bot Demo y Telegram, Social Demo, Crown Credits (Bronze→King) y Waitlist',
};

export const PROMO_PRESETS: PromoPreset[] = [
  {
    id: 'full_site_reel_tour',
    label: {
      it: 'Sito Completo (Reel)',
      en: 'Full Site (Reel Tour)',
      es: 'Web Completa (Reel)',
    },
    goal: 'full_site',
    format: 'reel',
    themeId: 'editorial_gold',
    topic: FULL_SITE_TOPIC_DEFAULT,
    preferredSymbol: 'XAUUSD',
  },
  {
    id: 'full_site_carousel',
    label: {
      it: 'Sito Completo (Carosello)',
      en: 'Full Site (Carousel)',
      es: 'Web Completa (Carrusel)',
    },
    goal: 'full_site',
    format: 'carousel',
    themeId: 'market_terminal',
    topic: FULL_SITE_TOPIC_DEFAULT,
    preferredSymbol: 'XAUUSD',
  },
  {
    id: 'tg_gold_signals',
    label: {
      it: 'Sala Segnali XAUUSD',
      en: 'XAUUSD Signal Room',
      es: 'Sala Señales XAUUSD',
    },
    goal: 'telegram',
    format: 'reel',
    themeId: 'signal_card',
    topic: {
      it: 'Sala Segnali Telegram gratuita su Oro e Forex con livelli chiari Entry, SL, TP',
      en: 'Free Telegram Signal Room for Gold and Forex with clear Entry, SL, TP levels',
      es: 'Sala de Señales Telegram gratis para Oro y Forex con Entry, SL y TP claros',
    },
    preferredSymbol: 'XAUUSD',
  },
  {
    id: 'fp_bot_priority',
    label: {
      it: 'Bot MT5 in Arrivo',
      en: 'MT5 Bot Coming Soon',
      es: 'Bot MT5 Próximamente',
    },
    goal: 'fptrading',
    format: 'carousel',
    themeId: 'editorial_gold',
    topic: {
      it: 'Come entrare in lista prioritaria per il Bot automatico APM su FP Trading',
      en: 'How to join the priority list for the automated APM Bot on FP Trading',
      es: 'Cómo entrar en la lista prioritaria del Bot automático APM en FP Trading',
    },
    preferredSymbol: 'EURUSD',
  },
  {
    id: 'risk_rule_1pct',
    label: {
      it: 'Regola 1% Rischio',
      en: '1% Risk Rule',
      es: 'Regla 1% Riesgo',
    },
    goal: 'instagram',
    format: 'carousel',
    themeId: 'split_impact',
    topic: {
      it: 'Perché rischiare al massimo l’1% a operazione salva il conto nel lungo periodo',
      en: 'Why risking max 1% per trade protects your trading account long term',
      es: 'Por qué arriesgar máximo el 1% por operación protege tu cuenta a largo plazo',
    },
    preferredSymbol: 'XAUUSD',
  },
  {
    id: 'free_platform_tools',
    label: {
      it: 'Strumenti Gratuiti',
      en: 'Free Trading Tools',
      es: 'Herramientas Gratis',
    },
    goal: 'website',
    format: 'reel',
    themeId: 'market_terminal',
    topic: {
      it: 'Grafici TradingView Live, Calcolatore Rischio, Scanner e Academy in un solo sito',
      en: 'TradingView Live charts, Risk Calculator, Scanner and Academy in one platform',
      es: 'Gráficos TradingView Live, Calculadora de Riesgo, Escáner y Academia en una web',
    },
    preferredSymbol: 'BTCUSD',
  },
  {
    id: 'daily_tg_story',
    label: {
      it: 'Story Promo Telegram',
      en: 'Telegram Promo Story',
      es: 'Story Promo Telegram',
    },
    goal: 'telegram',
    format: 'story',
    themeId: 'signal_card',
    topic: {
      it: 'Segui i nuovi segnali automatici TradingView Live nella Sala Telegram',
      en: 'Follow the new automated TradingView Live signals inside the Telegram Room',
      es: 'Sigue las nuevas señales automáticas TradingView Live en Telegram',
    },
    preferredSymbol: 'NAS100',
  },
];

export function formatSecondRange(startSec: number, endSec: number): string {
  const fmt = (s: number) => `0:${String(Math.max(0, Math.round(s))).padStart(2, '0')}`;
  return `${fmt(startSec)} - ${fmt(endSec)}`;
}

export function buildPromoSafeMargins(
  width: number,
  height: number,
  format: PromoFormat
): { padX: number; top: number; bottom: number } {
  const vertical = format === 'reel' || format === 'story';
  return {
    padX: Math.round(width * 0.08),
    top: Math.round(height * (vertical ? 0.13 : 0.095)),
    bottom: Math.round(height * (vertical ? 0.195 : 0.12)),
  };
}

export function buildPromoFilename(
  format: PromoFormat,
  topic: string,
  suffix: string,
  ext: string
): string {
  const slug =
    topic
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 26) || 'promo';
  const cleanSuffix = suffix ? `_${suffix}` : '';
  return `APM_${format}_${slug}${cleanSuffix}.${ext}`;
}

export function formatPromoHashtags(tags: string[]): string {
  return Array.from(
    new Set(
      tags
        .map((t) => t.trim().replace(/^#+/, '').replace(/\s+/g, ''))
        .filter(Boolean)
    )
  )
    .map((t) => `#${t}`)
    .join(' ');
}

export function buildAssetPromoContext(
  asset: MarketAsset | undefined,
  fallbackSymbol = 'XAUUSD'
): PromoAssetContext {
  const symbol = (asset?.symbol || fallbackSymbol).toUpperCase();
  const rawPrice =
    asset?.price ??
    (symbol.includes('XAU') ? 2652.4 : symbol.includes('BTC') ? 96420 : 1.0845);
  const changePct = typeof asset?.changePct24h === 'number' ? asset.changePct24h : 0.42;
  const isBullish = asset?.bias
    ? asset.bias !== 'Ribassista'
    : changePct >= 0;
  const decimals =
    typeof asset?.decimals === 'number'
      ? asset.decimals
      : rawPrice >= 1000
        ? 2
        : rawPrice >= 10
          ? 2
          : 4;
  const stepPct =
    symbol.includes('BTC') || symbol.includes('ETH')
      ? 0.012
      : symbol.includes('XAU')
        ? 0.0032
        : 0.0022;
  const fallbackRisk = rawPrice * stepPct;
  const entry = Number(rawPrice.toFixed(decimals));
  const hasRealLevels =
    typeof asset?.invalidationLevel === 'number' &&
    asset.invalidationLevel > 0 &&
    typeof asset?.targetZone === 'number' &&
    asset.targetZone > 0 &&
    ((isBullish && asset.invalidationLevel < entry && asset.targetZone > entry) ||
      (!isBullish && asset.invalidationLevel > entry && asset.targetZone < entry));

  const stopLoss = Number(
    (hasRealLevels
      ? asset!.invalidationLevel
      : isBullish
        ? rawPrice - fallbackRisk
        : rawPrice + fallbackRisk
    ).toFixed(decimals)
  );
  const takeProfit = Number(
    (hasRealLevels
      ? asset!.targetZone
      : isBullish
        ? rawPrice + fallbackRisk * 2
        : rawPrice - fallbackRisk * 2
    ).toFixed(decimals)
  );
  const riskDist = Math.abs(entry - stopLoss);
  const rewardDist = Math.abs(takeProfit - entry);
  const rrVal =
    hasRealLevels && riskDist > 0
      ? rewardDist / riskDist
      : typeof asset?.theoreticalRR === 'number' && asset.theoreticalRR > 0
        ? asset.theoreticalRR
        : 2.0;

  return {
    symbol,
    price: entry,
    changePct,
    timeframe: asset?.timeframe || '1H',
    isBullish,
    entry,
    stopLoss,
    takeProfit,
    rrStr: `1:${rrVal.toFixed(1)}`,
  };
}

export function replaceLegacyDomain(text: string): string {
  if (!text) return text;
  return text
    .replace(/https?:\/\/(?:www\.)?apmtradinglab\.com/gi, 'https://apm-trading-lab.ai.studio')
    .replace(/(?<!@)\b(?:www\.)?apmtradinglab\.com\b/gi, (match) =>
      match === match.toUpperCase() ? 'APM-TRADING-LAB.AI.STUDIO' : 'apm-trading-lab.ai.studio'
    );
}

export function normalizePromoDraftDomain(draft: PromoDraft): PromoDraft {
  return {
    ...draft,
    hook: replaceLegacyDomain(draft.hook),
    hookTag: draft.hookTag ? replaceLegacyDomain(draft.hookTag) : draft.hookTag,
    subtitle: replaceLegacyDomain(draft.subtitle),
    ctaText: replaceLegacyDomain(draft.ctaText),
    caption: replaceLegacyDomain(draft.caption),
    pinnedComment: replaceLegacyDomain(draft.pinnedComment),
    slides: draft.slides.map((s) => ({
      ...s,
      kicker: replaceLegacyDomain(s.kicker),
      heading: replaceLegacyDomain(s.heading),
      body: replaceLegacyDomain(s.body),
    })),
    reelBeats: draft.reelBeats.map((b) => ({
      ...b,
      visualText: replaceLegacyDomain(b.visualText),
      voiceover: replaceLegacyDomain(b.voiceover),
    })),
  };
}

export function getGoalDefaultCta(goal: PromoGoal, language: PromoLanguage): string {
  const map: Record<PromoGoal, Record<PromoLanguage, string>> = {
    full_site: {
      it: 'Scopri apm-trading-lab.ai.studio',
      en: 'Explore apm-trading-lab.ai.studio',
      es: 'Explora apm-trading-lab.ai.studio',
    },
    telegram: {
      it: 'Entra su Telegram @apmtradinglab',
      en: 'Join Telegram @apmtradinglab',
      es: 'Únete a Telegram @apmtradinglab',
    },
    website: {
      it: 'Prova APM Trading Lab — link in bio',
      en: 'Open APM Trading Lab — link in bio',
      es: 'Abre APM Trading Lab — link en bio',
    },
    fptrading: {
      it: 'Registrati su FP Trading — lista prioritaria',
      en: 'Register on FP Trading — priority list',
      es: 'Regístrate en FP Trading — acceso prioritario',
    },
    instagram: {
      it: 'Salva il post e segui @apmtradinglab',
      en: 'Save this post & follow @apmtradinglab',
      es: 'Guarda el post y sigue @apmtradinglab',
    },
  };
  return map[goal][language];
}

export function getGoalDefaultDisclaimer(language: PromoLanguage): string {
  if (language === 'en') {
    return 'Educational content only. Not financial advice. Trading involves risk of loss.';
  }
  if (language === 'es') {
    return 'Solo contenido educativo. No es asesoramiento financiero. Operar conlleva riesgos.';
  }
  return 'Contenuto educativo e informativo. Non è consulenza finanziaria. Il trading comporta rischi.';
}

export function retargetReelBeatsDuration(
  beats: PromoReelBeat[],
  durationSec: PromoReelDuration
): PromoReelBeat[] {
  const list = beats.length > 0 ? beats : [];
  const count = Math.max(1, list.length);
  const step = durationSec / count;
  return list.map((b, idx) => {
    const startSec = Number((idx * step).toFixed(1));
    const endSec = Number(((idx + 1) * step).toFixed(1));
    return {
      ...b,
      startSec,
      endSec,
      secondRange: formatSecondRange(startSec, endSec),
    };
  });
}

export function generateLocalPromoDraft(params: {
  language: PromoLanguage;
  format: PromoFormat;
  promoGoal: PromoGoal;
  themeId: PromoThemeId;
  durationSec: PromoReelDuration;
  topic: string;
  asset?: MarketAsset;
  fallbackSymbol?: string;
  angleId?: PromoVideoAngle;
  tradeOutcome?: PromoTradeOutcome;
}): PromoDraft {
  const { language, format, promoGoal, themeId, durationSec } = params;
  const ctx = buildAssetPromoContext(params.asset, params.fallbackSymbol);
  const angleId: PromoVideoAngle = params.angleId ?? 'contrarian';
  const tradeOutcome: PromoTradeOutcome = params.tradeOutcome ?? 'tp_hit';
  const cleanTopic = params.topic.trim() || `${ctx.symbol} · TradingView Live`;
  const ctaText = getGoalDefaultCta(promoGoal, language);
  const disclaimer = getGoalDefaultDisclaimer(language);

  const isIt = language === 'it';
  const isEs = language === 'es';
  const dirLabel = ctx.isBullish ? 'LONG' : 'SHORT';
  const chaseCandleIt = ctx.isBullish ? 'candela verde' : 'candela rossa';
  const chaseCandleEs = ctx.isBullish ? 'vela verde' : 'vela roja';
  const chaseCandleEn = ctx.isBullish ? 'green candle' : 'red candle';
  const outcomeTagIt =
    tradeOutcome === 'sl_hit'
      ? `Esempio SL · Rischio protetto`
      : tradeOutcome === 'setup_only'
        ? `Livelli ${dirLabel} Live`
        : `Esempio TP (${ctx.rrStr})`;
  const outcomeTagEn =
    tradeOutcome === 'sl_hit'
      ? `SL Example · Risk Capped`
      : tradeOutcome === 'setup_only'
        ? `Live ${dirLabel} Levels`
        : `TP Example (${ctx.rrStr})`;
  const outcomeTagEs =
    tradeOutcome === 'sl_hit'
      ? `Ejemplo SL · Riesgo limitado`
      : tradeOutcome === 'setup_only'
        ? `Niveles ${dirLabel} Live`
        : `Ejemplo TP (${ctx.rrStr})`;

  // Angle-specific viral hooks & 4-scene contrast copy designed for maximum watch-time & stop-rate
  const angleCopy: Record<
    PromoVideoAngle,
    {
      hook: string;
      hookTag: string;
      mistakeLine: string;
      proLine: string;
      statBadge: string;
      subtitle: string;
      scene2Headline: string;
      scene3Headline: string;
      scene4Headline: string;
      vo: [string, string, string, string];
    }
  > = {
    contrarian: isIt
      ? {
          hook: `Smetti di inseguire ${ctx.symbol} quando il movimento è già partito`,
          hookTag: `${ctx.symbol} · FERMATI 3 SECONDI`,
          mistakeLine: `Entrare sull’ultima ${chaseCandleIt} senza Stop Loss né livello chiaro`,
          proLine: `Ingresso a ${ctx.entry} · SL ${ctx.stopLoss} · TP ${ctx.takeProfit} (${ctx.rrStr})`,
          statBadge: `R:R ${ctx.rrStr} · STOP LOSS DEFINITO`,
          subtitle: `${dirLabel} ${ctx.symbol} (${ctx.timeframe}) · Entry, SL, TP e gestione 1%`,
          scene2Headline: `Perché il 90% sbaglia l’ingresso su ${ctx.symbol}`,
          scene3Headline: `${dirLabel} ${ctx.symbol} · ${outcomeTagIt}`,
          scene4Headline: 'Segui i livelli chiari ogni giorno',
          vo: [
            `Fermati tre secondi: stai ancora inseguendo ${ctx.symbol} quando la candela è già partita?`,
            `L'errore è cliccare a emozione. Nel metodo APM fissi Entry, Stop Loss e Take Profit prima.`,
            tradeOutcome === 'sl_hit'
              ? `Guarda le candele: anche quando scatta lo Stop Loss, il rischio resta fermo all'uno percento.`
              : `Guarda le candele: dall'ingresso ${ctx.entry} la struttura punta pulita al Take Profit ${ctx.takeProfit}.`,
            `Salva questo video e entra nella sala Telegram apmtradinglab dal link in bio.`,
          ],
        }
      : isEs
        ? {
            hook: `Deja de perseguir ${ctx.symbol} cuando el precio ya se fue`,
            hookTag: `${ctx.symbol} · PARA 3 SEGUNDOS`,
            mistakeLine: `Entrar en la última ${chaseCandleEs} sin Stop Loss ni invalidación`,
            proLine: `Entrada ${ctx.entry} · SL ${ctx.stopLoss} · TP ${ctx.takeProfit} (${ctx.rrStr})`,
            statBadge: `R:R ${ctx.rrStr} · STOP LOSS FIJO`,
            subtitle: `${dirLabel} ${ctx.symbol} (${ctx.timeframe}) · Entry, SL, TP y riesgo 1%`,
            scene2Headline: `Por qué tantos fallan la entrada en ${ctx.symbol}`,
            scene3Headline: `${dirLabel} ${ctx.symbol} · ${outcomeTagEs}`,
            scene4Headline: 'Sigue niveles claros cada sesión',
            vo: [
              `Para tres segundos: ¿sigues persiguiendo ${ctx.symbol} tarde?`,
              `El error es entrar por impulso. Nosotros fijamos entrada, stop y objetivo antes.`,
              `Mira las velas: entrada ${ctx.entry} con ratio ${ctx.rrStr}.`,
              `Guarda el vídeo y únete a apmtradinglab en Telegram.`,
            ],
          }
        : {
            hook: `Stop chasing ${ctx.symbol} after the candle already moved`,
            hookTag: `${ctx.symbol} · STOP FOR 3 SECONDS`,
            mistakeLine: `Chasing the last ${chaseCandleEn} with no Stop Loss or invalidation`,
            proLine: `Entry ${ctx.entry} · SL ${ctx.stopLoss} · TP ${ctx.takeProfit} (${ctx.rrStr})`,
            statBadge: `R:R ${ctx.rrStr} · DEFINED RISK`,
            subtitle: `${dirLabel} ${ctx.symbol} (${ctx.timeframe}) · Entry, SL, TP & 1% sizing`,
            scene2Headline: `Why most traders miss the entry on ${ctx.symbol}`,
            scene3Headline: `${dirLabel} ${ctx.symbol} · ${outcomeTagEn}`,
            scene4Headline: 'Get clean structured levels daily',
            vo: [
              `Stop for three seconds: are you still chasing ${ctx.symbol} after it moves?`,
              `Impulse kills accounts. Define Entry, Stop Loss and Take Profit first.`,
              `Watch the candles execute cleanly from ${ctx.entry} with ${ctx.rrStr} R:R.`,
              `Save this video and join apmtradinglab on Telegram via link in bio.`,
            ],
          },
    mistake_vs_pro: isIt
      ? {
          hook: `Errore comune vs Metodo APM su ${ctx.symbol}: guarda la differenza`,
          hookTag: `${ctx.symbol} · CONFRONTO DIRETTO`,
          mistakeLine: 'Spostare lo Stop Loss sperando che il mercato torni indietro',
          proLine: `Stop Loss fisso a ${ctx.stopLoss} e target ${ctx.takeProfit} (${ctx.rrStr})`,
          statBadge: `MAX 1% RISCHIO · ZERO EMOZIONI`,
          subtitle: `Disciplina matematica e dati TradingView Live su FP Trading`,
          scene2Headline: 'Due modi opposti di fare trading',
          scene3Headline: `${ctx.symbol} ${ctx.timeframe} · Livelli Live`,
          scene4Headline: 'Scegli il metodo, lascia l’azzardo',
          vo: [
            `Stesso grafico su ${ctx.symbol}, due risultati opposti: guarda la differenza.`,
            `Chi perde sposta lo Stop Loss. Chi ha metodo rispetta i livelli e rischia l'uno percento.`,
            `Esempio reale: ingresso ${ctx.entry}, invalidazione ${ctx.stopLoss}, target ${ctx.takeProfit}.`,
            `Salva il confronto e segui APM Trading Lab su Telegram.`,
          ],
        }
      : isEs
        ? {
            hook: `Error común vs Método APM en ${ctx.symbol}: mira la diferencia`,
            hookTag: `${ctx.symbol} · COMPARATIVA REAL`,
            mistakeLine: 'Mover el Stop Loss esperando que el precio gire solo',
            proLine: `Stop fijo en ${ctx.stopLoss} y objetivo ${ctx.takeProfit} (${ctx.rrStr})`,
            statBadge: `MÁX 1% RIESGO · SIN EMOCIONES`,
            subtitle: `Disciplina matemática y feed TradingView Live en FP Trading`,
            scene2Headline: 'Dos formas opuestas de operar',
            scene3Headline: `${ctx.symbol} ${ctx.timeframe} · Niveles Live`,
            scene4Headline: 'Elige estructura, deja el azar',
            vo: [
              `Mismo gráfico en ${ctx.symbol}, dos decisiones opuestas.`,
              `El error es mover el stop. El método respeta niveles y riesgo del uno por ciento.`,
              `Aquí ves entrada ${ctx.entry}, stop ${ctx.stopLoss} y objetivo ${ctx.takeProfit}.`,
              `Guarda esto y únete a APM Trading Lab en Telegram.`,
            ],
          }
        : {
            hook: `Retail mistake vs APM method on ${ctx.symbol}: spot the difference`,
            hookTag: `${ctx.symbol} · SIDE BY SIDE`,
            mistakeLine: 'Widening your Stop Loss hoping price turns around',
            proLine: `Fixed SL ${ctx.stopLoss}, target ${ctx.takeProfit}, R:R ${ctx.rrStr}`,
            statBadge: `MAX 1% RISK · NO GUESSWORK`,
            subtitle: `Mathematical discipline on live TradingView feeds`,
            scene2Headline: 'Same chart. Opposite habits.',
            scene3Headline: `${ctx.symbol} ${ctx.timeframe} · Live Levels`,
            scene4Headline: 'Trade structure, not hope',
            vo: [
              `Same ${ctx.symbol} chart, two completely different habits.`,
              `Retail moves the Stop Loss. Pros lock risk at one percent before clicking.`,
              `Live breakdown: Entry ${ctx.entry}, Stop ${ctx.stopLoss}, Target ${ctx.takeProfit}.`,
              `Save this and join APM Trading Lab on Telegram.`,
            ],
          },
    math_shock: isIt
      ? {
          hook: `Con R:R ${ctx.rrStr} non serve indovinare tutto su ${ctx.symbol}`,
          hookTag: `MATEMATICA · REGOLA 1%`,
          mistakeLine: 'Rischiare il 10% su una sola operazione per “recuperare subito”',
          proLine: `Rischio max 1% con rapporto ${ctx.rrStr}: basta disciplina costante`,
          statBadge: `1% RISCHIO → R:R ${ctx.rrStr}`,
          subtitle: `Calcola sempre lotti, invalidazione e target prima dell’apertura`,
          scene2Headline: 'La regola che protegge il conto',
          scene3Headline: `Piano ${dirLabel} ${ctx.symbol} · ${ctx.rrStr}`,
          scene4Headline: 'Strumenti gratuiti in APM Lab',
          vo: [
            `Con rapporto ${ctx.rrStr} non devi indovinare ogni trade su ${ctx.symbol}.`,
            `Chi rischia troppo si brucia in poche candele. Con l'uno percento proteggi il capitale.`,
            `Sul grafico live vedi subito quanto rischi e dove chiude lo scenario.`,
            `Prova la sala segnali e il calcolatore gratuito dal link in bio.`,
          ],
        }
      : isEs
        ? {
            hook: `Con R:R ${ctx.rrStr} no necesitas acertar todo en ${ctx.symbol}`,
            hookTag: `MATEMÁTICA · REGLA 1%`,
            mistakeLine: 'Arriesgar el 10% para intentar recuperar rápido',
            proLine: `Riesgo máx 1% con ratio ${ctx.rrStr}: consistencia real`,
            statBadge: `1% RIESGO → R:R ${ctx.rrStr}`,
            subtitle: `Calcula lotaje, stop loss y objetivo antes de abrir`,
            scene2Headline: 'La regla que salva tu cuenta',
            scene3Headline: `Plan ${dirLabel} ${ctx.symbol} · ${ctx.rrStr}`,
            scene4Headline: 'Herramientas gratis en APM Lab',
            vo: [
              `Con ratio ${ctx.rrStr} no necesitas acertar cada operación.`,
              `Arriesgar demasiado borra semanas. El uno por ciento protege tu capital.`,
              `El gráfico en vivo muestra riesgo y objetivo con total claridad.`,
              `Guarda el vídeo y entra a apmtradinglab en Telegram.`,
            ],
          }
        : {
            hook: `With ${ctx.rrStr} R:R you don’t need to win every ${ctx.symbol} trade`,
            hookTag: `THE MATH · 1% RULE`,
            mistakeLine: 'Risking 10% on one trade trying to make it back fast',
            proLine: `Cap risk at 1% with structured ${ctx.rrStr} setups`,
            statBadge: `1% RISK → R:R ${ctx.rrStr}`,
            subtitle: `Always calculate lot size, SL and TP before clicking buy or sell`,
            scene2Headline: 'The math that keeps you in the game',
            scene3Headline: `${dirLabel} ${ctx.symbol} · Live ${ctx.rrStr}`,
            scene4Headline: 'Free tools inside APM Lab',
            vo: [
              `With ${ctx.rrStr} risk reward you never need to predict every move.`,
              `Over-leveraging ends accounts. Capping risk at one percent keeps you sharp.`,
              `Watch the live chart map Entry, Stop Loss and target cleanly.`,
              `Save this reel and join APM Trading Lab on Telegram.`,
            ],
          },
    live_setup: isIt
      ? {
          hook: `Nuovo scenario ${ctx.symbol} (${ctx.timeframe}): livelli pronti a schermo`,
          hookTag: `LIVE FEED · ${ctx.symbol}`,
          mistakeLine: 'Entrare in ritardo dopo aver visto uno screenshot sui social',
          proLine: `Avviso in tempo reale con Entry ${ctx.entry}, SL ${ctx.stopLoss}, TP ${ctx.takeProfit}`,
          statBadge: `${dirLabel} · ${ctx.changePct >= 0 ? '+' : ''}${ctx.changePct.toFixed(2)}%`,
          subtitle: `Dati reali TradingView Live · Sala Segnali @apmtradinglab`,
          scene2Headline: 'Cosa ricevi dentro la Sala Telegram',
          scene3Headline: `${ctx.symbol} Live · Terminale Reale`,
          scene4Headline: 'Non perdere il prossimo livello',
          vo: [
            `Ecco come esce uno scenario pulito su ${ctx.symbol} in tempo reale.`,
            `Niente screenshot confusi: ricevi Entry, Stop Loss e Take Profit prima di valutare.`,
            `Tutto basato su candele reali TradingView Live e rapporto ${ctx.rrStr}.`,
            `Entra gratis nel canale Telegram apmtradinglab dal link in bio.`,
          ],
        }
      : isEs
        ? {
            hook: `Nuevo escenario ${ctx.symbol} (${ctx.timeframe}): niveles en pantalla`,
            hookTag: `EN VIVO · ${ctx.symbol}`,
            mistakeLine: 'Entrar tarde tras ver una captura sin contexto',
            proLine: `Alerta en vivo con Entry ${ctx.entry}, SL ${ctx.stopLoss} y TP ${ctx.takeProfit}`,
            statBadge: `${dirLabel} · ${ctx.changePct >= 0 ? '+' : ''}${ctx.changePct.toFixed(2)}%`,
            subtitle: `Datos reales TradingView Live · Sala @apmtradinglab`,
            scene2Headline: 'Qué ves dentro de Telegram',
            scene3Headline: `${ctx.symbol} Live · Terminal Real`,
            scene4Headline: 'No te pierdas el próximo nivel',
            vo: [
              `Así se estructura un aviso limpio de ${ctx.symbol} en tiempo real.`,
              `Sin ruido: Entry, Stop Loss y objetivo definidos desde el primer segundo.`,
              `Todo conectado a velas reales de TradingView Live.`,
              `Únete gratis a apmtradinglab en Telegram.`,
            ],
          }
        : {
            hook: `Fresh ${ctx.symbol} (${ctx.timeframe}) breakdown: watch these levels`,
            hookTag: `LIVE FEED · ${ctx.symbol}`,
            mistakeLine: 'Chasing delayed screenshots with zero invalidation price',
            proLine: `Real-time alert: Entry ${ctx.entry}, SL ${ctx.stopLoss}, TP ${ctx.takeProfit}`,
            statBadge: `${dirLabel} · ${ctx.changePct >= 0 ? '+' : ''}${ctx.changePct.toFixed(2)}%`,
            subtitle: `Real TradingView Live candles · @apmtradinglab`,
            scene2Headline: 'What every APM alert includes',
            scene3Headline: `${ctx.symbol} Live · Chart Terminal`,
            scene4Headline: 'Stay ahead of the next setup',
            vo: [
              `Here is how a clean ${ctx.symbol} setup looks in real time.`,
              `No clutter: Entry, Stop Loss and target are mapped clearly.`,
              `Built directly on live TradingView candles with ${ctx.rrStr} R:R.`,
              `Tap link in bio to join apmtradinglab on Telegram.`,
            ],
          },
    checklist: isIt
      ? {
          hook: `3 controlli prima di aprire ${ctx.symbol} (salva questo Reel)`,
          hookTag: `CHECKLIST · 3 STEP`,
          mistakeLine: 'Aprire l’ordine di fretta senza controllare struttura e lotti',
          proLine: `1) Livello ${ctx.entry} · 2) Stop ${ctx.stopLoss} · 3) Max 1% rischio`,
          statBadge: `3 REGOLE · ${ctx.symbol} ${ctx.timeframe}`,
          subtitle: `Usa questo schema su ogni coppia Forex, Oro e Indici`,
          scene2Headline: 'Prima di cliccare, fai questo check',
          scene3Headline: `Verifica Live su ${ctx.symbol}`,
          scene4Headline: 'Salva per la prossima sessione',
          vo: [
            `Tre controlli rapidi prima di aprire qualsiasi ordine su ${ctx.symbol}.`,
            `Mai entrare di fretta: controlla livello, Stop Loss e massimo uno percento di rischio.`,
            `Osserva le candele reali e verifica se il rapporto ${ctx.rrStr} è pulito.`,
            `Salva il video e unisciti al laboratorio APM su Telegram.`,
          ],
        }
      : isEs
        ? {
            hook: `3 pasos antes de abrir ${ctx.symbol} (guarda este vídeo)`,
            hookTag: `CHECKLIST · 3 PASOS`,
            mistakeLine: 'Abrir órdenes con prisa sin revisar estructura ni lotaje',
            proLine: `1) Nivel ${ctx.entry} · 2) Stop ${ctx.stopLoss} · 3) Máx 1% riesgo`,
            statBadge: `3 REGLAS · ${ctx.symbol} ${ctx.timeframe}`,
            subtitle: `Aplica este método en Oro, Forex e Índices`,
            scene2Headline: 'Revisa esto antes de entrar',
            scene3Headline: `Validación Live en ${ctx.symbol}`,
            scene4Headline: 'Guárdalo para tu próxima sesión',
            vo: [
              `Tres pasos antes de abrir cualquier operación en ${ctx.symbol}.`,
              `Nunca entres con prisa: revisa nivel, stop y riesgo del uno por ciento.`,
              `Confirma en el gráfico en vivo que el ratio ${ctx.rrStr} tiene sentido.`,
              `Guarda el vídeo y entra a apmtradinglab en Telegram.`,
            ],
          }
        : {
            hook: `3 checks before you touch ${ctx.symbol} (save this Reel)`,
            hookTag: `3-STEP CHECKLIST`,
            mistakeLine: 'Placing rushed orders without sizing or clear invalidation',
            proLine: `1) Level ${ctx.entry} · 2) SL ${ctx.stopLoss} · 3) Max 1% risk`,
            statBadge: `3 RULES · ${ctx.symbol} ${ctx.timeframe}`,
            subtitle: `Repeat this checklist across Gold, Forex and Indices`,
            scene2Headline: 'Run this quick check first',
            scene3Headline: `Live Proof on ${ctx.symbol}`,
            scene4Headline: 'Save for your next session',
            vo: [
              `Run these three checks before touching ${ctx.symbol}.`,
              `Never rush entries: check level, stop loss and one percent max risk.`,
              `Confirm the live candles give a clean ${ctx.rrStr} ratio.`,
              `Save this reel and join APM Trading Lab on Telegram.`,
            ],
          },
  };

  const chosen = angleCopy[angleId];
  let hook = chosen.hook;
  let subtitle = chosen.subtitle;
  let hookTag = chosen.hookTag;
  let mistakeLine = chosen.mistakeLine;
  let proLine = chosen.proLine;
  let statBadge = chosen.statBadge;

  // Goal-specific accent override so FP Trading / Website / Full Site remain crystal clear
  let customFullSiteSlides: PromoSlide[] | null = null;
  let customFullSiteBeats: PromoReelBeat[] | null = null;
  let customFullSiteCaption: string | null = null;
  let customFullSitePinned: string | null = null;
  let customFullSiteTags: string[] | null = null;
  let customFullSitePoll: { q: string; opts: [string, string] } | null = null;

  if (promoGoal === 'full_site') {
    const fullSiteByAngle: Record<
      PromoVideoAngle,
      { hook: string; tag: string; stat: string; sub: string }
    > = {
      contrarian: isIt
        ? {
            hook: 'Smetti di usare 6 app diverse: ecco tutto APM Trading Lab',
            tag: 'ECOSISTEMA COMPLETO · 10 STRUMENTI',
            stat: 'DASHBOARD · GRAFICI · JOURNAL · ACADEMY · BOT DEMO',
            sub: 'Un solo sito educativo con tutti gli strumenti per studiare e gestire il rischio',
          }
        : isEs
          ? {
              hook: 'Deja de usar 6 apps distintas: todo APM Trading Lab en una web',
              tag: 'ECOSISTEMA COMPLETO · 10 MÓDULOS',
              stat: 'DASHBOARD · GRÁFICOS · DIARIO · ACADEMIA · BOT DEMO',
              sub: 'Una sola suite educativa con todas las herramientas para operar con método',
            }
          : {
              hook: 'Stop juggling 6 different apps: meet the full APM Trading Lab',
              tag: 'FULL ECOSYSTEM · 10 MODULES',
              stat: 'DASHBOARD · CHARTS · JOURNAL · ACADEMY · DEMO BOT',
              sub: 'One educational trading suite uniting analysis, risk math, study & community',
            },
      mistake_vs_pro: isIt
        ? {
            hook: 'Fogli sparsi vs Un solo Desk completo: scopri APM Trading Lab',
            tag: 'PRIMA & DOPO · SITO COMPLETO',
            stat: '10 SEZIONI INTEGRATE · ZERO CAOS',
            sub: 'Dalla watchlist TradingView Live al Journal P&L, Academy e Crown Credits',
          }
        : isEs
          ? {
              hook: 'Hojas sueltas vs Un solo panel completo: APM Trading Lab',
              tag: 'ANTES Y DESPUÉS · WEB COMPLETA',
              stat: '10 SECCIONES INTEGRADAS · CERO CAOS',
              sub: 'De gráficos TradingView Live a Diario P&L, Academia y Crown Credits',
            }
          : {
              hook: 'Scattered spreadsheets vs One complete trading desk',
              tag: 'BEFORE & AFTER · FULL SUITE',
              stat: '10 INTEGRATED MODULES · ONE WORKFLOW',
              sub: 'From live TradingView charts to P&L Journal, Academy & Crown Credits',
            },
      math_shock: isIt
        ? {
            hook: '10 strumenti gratuiti in un solo sito per la regola dell’1%',
            tag: 'TOUR COMPLETO · ZERO COSTI',
            stat: 'RISCHIO 1% · BACKTEST · QUIZ · CROWN CREDITS',
            sub: 'Grafici, calcolatore lotti, Strategy Builder, Bot Demo e premi educativi senza soldi',
          }
        : isEs
          ? {
              hook: '10 herramientas educativas en una sola web con regla del 1%',
              tag: 'TOUR COMPLETO · GRATIS',
              stat: 'RIESGO 1% · BACKTEST · QUIZ · CROWN CREDITS',
              sub: 'Gráficos, calculadora, Strategy Builder, Bot Demo y recompensas sin dinero',
            }
          : {
              hook: '10 educational trading tools inside one site built on 1% risk',
              tag: 'FULL TOUR · NO SUBSCRIPTIONS',
              stat: '1% RISK · BACKTEST · QUIZZES · CROWN CREDITS',
              sub: 'Live charts, lot sizing, Strategy Builder, Demo Bot & non-cash rewards',
            },
      live_setup: isIt
        ? {
            hook: `Dentro APM Trading Lab: da ${ctx.symbol} Live a Journal, Academy e Bot`,
            tag: 'TOUR INTERATTIVO · LIVE',
            stat: `${ctx.symbol} LIVE + 9 SEZIONI COMPLETE`,
            sub: 'Analizza mercati reali, traccia il P&L, studia e sblocca livelli Bronze → King',
          }
        : isEs
          ? {
              hook: `Dentro de APM Trading Lab: de ${ctx.symbol} Live a Diario y Academia`,
              tag: 'TOUR EN VIVO · WEB COMPLETA',
              stat: `${ctx.symbol} LIVE + 9 SECCIONES COMPLETAS`,
              sub: 'Analiza mercados reales, registra P&L, aprende y sube de Bronze a King',
            }
          : {
              hook: `Inside APM Trading Lab: from ${ctx.symbol} Live to Journal & Academy`,
              tag: 'LIVE TOUR · FULL PLATFORM',
              stat: `${ctx.symbol} LIVE + 9 COMPLETE TOOLS`,
              sub: 'Analyze live feeds, log P&L, study modules & unlock Bronze → King badges',
            },
      checklist: isIt
        ? {
            hook: 'Il percorso completo APM in 1 solo sito: salva questo tour',
            tag: 'GUIDA COMPLETA · 10 PILASTRI',
            stat: 'ANALISI → RISCHIO → JOURNAL → ACADEMY → BOT',
            sub: 'Ogni funzione che trovi oggi dentro APM Trading Lab in un colpo d’occhio',
          }
        : isEs
          ? {
              hook: 'El mapa completo de APM en una sola web: guarda este tour',
              tag: 'GUÍA COMPLETA · 10 PILARES',
              stat: 'ANÁLISIS → RIESGO → DIARIO → ACADEMIA → BOT',
              sub: 'Todo lo que incluye APM Trading Lab hoy en un solo vistazo',
            }
          : {
              hook: 'The complete APM roadmap in one site: save this full tour',
              tag: 'COMPLETE MAP · 10 PILLARS',
              stat: 'CHARTS → RISK → JOURNAL → ACADEMY → BOT',
              sub: 'Every single feature live inside APM Trading Lab right now',
            },
    };
    const fs = fullSiteByAngle[angleId];
    hook = fs.hook;
    hookTag = fs.tag;
    statBadge = fs.stat;
    subtitle = fs.sub;
    mistakeLine = isIt
      ? 'Aprire un grafico qui, il calcolatore altrove e zero Journal ordinato'
      : isEs
        ? 'Usar gráficos en un sitio, calculadora en otro y sin Diario ordenado'
        : 'Charts in one tab, sizing on a napkin, and zero structured Journal';
    proLine = isIt
      ? 'Tutto unito in APM Lab: Dashboard, Scanner, Journal, Academy, Bot Demo & Crown Credits'
      : isEs
        ? 'Todo unido en APM Lab: Dashboard, Escáner, Diario, Academia, Bot Demo y Crown Credits'
        : 'All-in-one APM Lab: Dashboard, Scanner, Journal, Academy, Demo Bot & Crown Credits';

    customFullSiteSlides = isIt
      ? [
          { slideNumber: 1, kicker: hookTag, heading: hook, body: subtitle },
          {
            slideNumber: 2,
            kicker: '02 · ANALISI & CONTI',
            heading: 'Dashboard Multi-Conto, Grafici & Scanner',
            body: 'Switch Demo/Live, target mensili, drawdown, candele TradingView Live, confluenze multi-timeframe e sessioni.',
          },
          {
            slideNumber: 3,
            kicker: '03 · RISCHIO & DISCIPLINA',
            heading: 'Journal P&L, Calcolatore 1% & Checklist',
            body: 'Calendario P&L multi-conto, storico trade, position sizing matematico R:R e Checklist Pre-Trade a 7 step.',
          },
          {
            slideNumber: 4,
            kicker: '04 · STUDIO & STRATEGIE',
            heading: 'Strategy Builder, Backtest & Academy',
            body: 'Playbook salvabili, bar replay, test storici, moduli Academy con quiz, laboratori interattivi e attestato.',
          },
          {
            slideNumber: 5,
            kicker: '05 · COMMUNITY & REWARDS',
            heading: 'Bot Demo, Telegram, Social & Crown Credits',
            body: 'Anteprima bot paper trasparente, Sala @apmtradinglab, Social Demo e livelli Bronze → King (zero soldi/depositi).',
          },
          {
            slideNumber: 6,
            kicker: '06 · PROVALO GRATIS',
            heading: ctaText,
            body: `Waitlist accesso anticipato, Box Idee & ${disclaimer}`,
          },
        ]
      : isEs
        ? [
            { slideNumber: 1, kicker: hookTag, heading: hook, body: subtitle },
            {
              slideNumber: 2,
              kicker: '02 · ANÁLISIS Y CUENTAS',
              heading: 'Dashboard Multicuenta, Gráficos y Escáner',
              body: 'Cambio Demo/Live, metas mensuales, drawdown, TradingView Live, confluencias y sesiones Forex.',
            },
            {
              slideNumber: 3,
              kicker: '03 · RIESGO Y DISCIPLINA',
              heading: 'Diario P&L, Calculadora 1% y Checklist',
              body: 'Calendario P&L multicuenta, historial de trades, lotaje exacto R:R y Checklist Pre-Trade de 7 pasos.',
            },
            {
              slideNumber: 4,
              kicker: '04 · ESTUDIO Y ESTRATEGIAS',
              heading: 'Strategy Builder, Backtest y Academia',
              body: 'Playbooks guardables, bar replay, simulaciones históricas, Academia con quiz, laboratorios y certificado.',
            },
            {
              slideNumber: 5,
              kicker: '05 · COMUNIDAD Y PREMIOS',
              heading: 'Bot Demo, Telegram, Social y Crown Credits',
              body: 'Bot paper transparente, Sala @apmtradinglab, Social Demo y niveles Bronze → King sin dinero ni depósitos.',
            },
            {
              slideNumber: 6,
              kicker: '06 · EXPLÓRALO GRATIS',
              heading: ctaText,
              body: `Waitlist de acceso anticipado, Buzón Ideas y ${disclaimer}`,
            },
          ]
        : [
            { slideNumber: 1, kicker: hookTag, heading: hook, body: subtitle },
            {
              slideNumber: 2,
              kicker: '02 · ANALYSIS & DESK',
              heading: 'Multi-Account Dashboard, Charts & Scanner',
              body: 'Demo/Live switch, monthly targets, drawdown tracker, live TradingView feeds, confluences & sessions.',
            },
            {
              slideNumber: 3,
              kicker: '03 · RISK & DISCIPLINE',
              heading: 'P&L Journal, 1% Calculator & Checklist',
              body: 'Daily P&L calendar, trade log, exact position sizing, R:R simulator & 7-step Pre-Trade Checklist.',
            },
            {
              slideNumber: 4,
              kicker: '04 · STUDY & PLAYBOOKS',
              heading: 'Strategy Builder, Backtest & Academy',
              body: 'Saveable playbooks, bar replay, backtest simulator, structured Academy modules, quizzes, labs & cert.',
            },
            {
              slideNumber: 5,
              kicker: '05 · COMMUNITY & REWARDS',
              heading: 'Demo Bot, Telegram, Social & Crown Credits',
              body: 'Transparent paper bot journal, @apmtradinglab room, Social Demo & Bronze → King unlocks (zero cash).',
            },
            {
              slideNumber: 6,
              kicker: '06 · EXPLORE FREE',
              heading: ctaText,
              body: `Early-access Waitlist, Ideas Box & ${disclaimer}`,
            },
          ];

    customFullSiteBeats = isIt
      ? [
          {
            startSec: 0,
            endSec: 3,
            secondRange: '0:00 - 0:03',
            visualText: hook,
            action: subtitle,
            voiceover: 'Smetti di saltare tra sei app diverse: ti mostro tutto dentro APM Trading Lab.',
          },
          {
            startSec: 3,
            endSec: 6,
            secondRange: '0:03 - 0:06',
            visualText: '6 strumenti operativi in un solo desk',
            action: 'Dashboard Demo/Live · Grafici & Scanner · Journal P&L · Calcolatore 1% · Strategy Builder · Academy',
            voiceover: 'Hai Dashboard multi-conto, grafici e scanner live, Journal P&L, calcolatore uno percento, Strategy Builder e Academy.',
          },
          {
            startSec: 6,
            endSec: 9,
            secondRange: '0:06 - 0:09',
            visualText: `Bot Demo, Telegram, Social & ${ctx.symbol} Live`,
            action: 'Anteprima Bot · @apmtradinglab · Social Demo · Crown Credits Bronze→King · Waitlist & Box Idee',
            voiceover: 'In più anteprima Bot demo, sala Telegram, Social demo, Crown Credits da Bronze a King e waitlist.',
          },
          {
            startSec: 9,
            endSec: 12,
            secondRange: '0:09 - 0:12',
            visualText: 'Tutto in un solo laboratorio gratuito',
            action: ctaText,
            voiceover: 'Salva questo tour e apri il sito completo APM Trading Lab dal link in bio.',
          },
        ]
      : isEs
        ? [
            {
              startSec: 0,
              endSec: 3,
              secondRange: '0:00 - 0:03',
              visualText: hook,
              action: subtitle,
              voiceover: 'Deja de saltar entre seis apps: mira todo lo que incluye APM Trading Lab.',
            },
            {
              startSec: 3,
              endSec: 6,
              secondRange: '0:03 - 0:06',
              visualText: '6 herramientas clave en un solo panel',
              action: 'Dashboard Demo/Live · Gráficos y Escáner · Diario P&L · Calculadora 1% · Strategy Builder · Academia',
              voiceover: 'Tienes Dashboard multicuenta, gráficos en vivo, Diario P&L, calculadora del uno por ciento, Strategy Builder y Academia.',
            },
            {
              startSec: 6,
              endSec: 9,
              secondRange: '0:06 - 0:09',
              visualText: `Bot Demo, Telegram, Social y ${ctx.symbol} Live`,
              action: 'Bot Demo · @apmtradinglab · Social Demo · Crown Credits Bronze→King · Waitlist y Buzón Ideas',
              voiceover: 'Además Bot demo transparente, Telegram, Social demo, Crown Credits de Bronze a King y waitlist.',
            },
            {
              startSec: 9,
              endSec: 12,
              secondRange: '0:09 - 0:12',
              visualText: 'Todo el ecosistema en una sola web',
              action: ctaText,
              voiceover: 'Guarda este tour y explora APM Trading Lab desde el enlace en bio.',
            },
          ]
        : [
            {
              startSec: 0,
              endSec: 3,
              secondRange: '0:00 - 0:03',
              visualText: hook,
              action: subtitle,
              voiceover: 'Stop bouncing between six apps — here is everything inside APM Trading Lab.',
            },
            {
              startSec: 3,
              endSec: 6,
              secondRange: '0:03 - 0:06',
              visualText: '6 core trading tools in one desk',
              action: 'Demo/Live Dashboard · Live Charts & Scanner · P&L Journal · 1% Calc · Strategy Builder · Academy',
              voiceover: 'Multi-account dashboard, live charts and scanner, P&L journal, one-percent sizing, strategy builder and Academy.',
            },
            {
              startSec: 6,
              endSec: 9,
              secondRange: '0:06 - 0:09',
              visualText: `Demo Bot, Telegram, Social & ${ctx.symbol} Live`,
              action: 'Paper Bot Preview · @apmtradinglab · Social Demo · Crown Credits Bronze→King · Waitlist & Ideas Box',
              voiceover: 'Plus transparent demo bot preview, Telegram room, social demo, non-cash Crown Credits and early waitlist.',
            },
            {
              startSec: 9,
              endSec: 12,
              secondRange: '0:09 - 0:12',
              visualText: 'One complete educational trading suite',
              action: ctaText,
              voiceover: 'Save this tour and open the full APM Trading Lab platform via link in bio.',
            },
          ];

    customFullSiteTags = isIt
      ? ['APMTradingLab', 'TradingItalia', 'AnalisiTecnica', 'TradingJournal', 'AcademyTrading', 'GestioneDelRischio', 'TradingView', 'ForexItalia']
      : isEs
        ? ['APMTradingLab', 'TradingEspanol', 'AnalisisTecnico', 'DiarioTrading', 'AcademiaTrading', 'GestionDeRiesgo', 'TradingView', 'ForexEspanol']
        : ['APMTradingLab', 'TradingPlatform', 'TradingJournal', 'RiskManagement', 'PriceAction', 'TradingEducation', 'TradingView', 'ForexTrading'];

    const featureBullets = APM_FULL_SITE_FEATURES.map((f) => `• ${f.title[language]} — ${f.shortDesc[language]}`).join('\n');
    const qFull = isIt
      ? 'Quale di queste 10 sezioni proveresti per prima? Scrivi il numero nei commenti!'
      : isEs
        ? '¿Cuál de estas 10 secciones probarías primero? ¡Escribe el número en comentarios!'
        : 'Which of these 10 tools would you try first? Drop the number in the comments!';

    customFullSiteCaption = [
      hook,
      '',
      isIt ? 'Ecco TUTTO quello che trovi dentro APM Trading Lab:' : isEs ? 'Esto es TODO lo que incluye APM Trading Lab:' : 'Here is EVERYTHING live inside APM Trading Lab:',
      featureBullets,
      '',
      `▸ ${qFull}`,
      `▸ ${ctaText}`,
      '▸ Telegram: https://t.me/apmtradinglab',
      '',
      disclaimer,
      '',
      formatPromoHashtags(customFullSiteTags),
    ].join('\n');

    customFullSitePinned = `${ctaText} · ${qFull}`;
    customFullSitePoll = isIt
      ? { q: 'Quale sezione APM vuoi aprire subito?', opts: ['Grafici & Bot Demo', 'Journal & Academy'] }
      : isEs
        ? { q: '¿Qué sección de APM quieres probar primero?', opts: ['Gráficos y Bot', 'Diario y Academia'] }
        : { q: 'Which APM section would you open first?', opts: ['Charts & Demo Bot', 'Journal & Academy'] };
  } else if (promoGoal === 'fptrading' && angleId === 'contrarian') {
    hook = isIt
      ? `Bot MT5 APM in arrivo: prenota l’accesso gratuito su FP Trading`
      : isEs
        ? `Bot MT5 APM en camino: reserva tu plaza gratis en FP Trading`
        : `APM MT5 Bot coming soon: reserve free priority on FP Trading`;
    hookTag = isIt ? 'LISTA PRIORITARIA · GRATIS' : isEs ? 'LISTA PRIORITARIA' : 'PRIORITY ACCESS';
    mistakeLine = isIt
      ? 'Aspettare l’ultimo giorno quando la lista prioritaria è chiusa'
      : 'Waiting until launch day after priority spots close';
    proLine = isIt
      ? 'Registrazione rapida su FP Trading · nessun deposito minimo richiesto'
      : 'Fast FP Trading registration · no minimum deposit required';
    statBadge = isIt ? 'NESSUN DEPOSITO MINIMO' : 'NO MINIMUM DEPOSIT';
    subtitle = isIt
      ? 'Nessun deposito minimo richiesto: ti basta registrarti su FP Trading'
      : isEs
        ? 'Sin depósito mínimo: solo regístrate en FP Trading'
        : 'No minimum deposit required: register on FP Trading';
  } else if (promoGoal === 'website' && angleId === 'contrarian') {
    hook = isIt
      ? `Un solo desk: grafici reali, scanner, calcolatore e Academy`
      : isEs
        ? `Un solo panel: gráficos reales, escáner, calculadora y Academia`
        : `One desk: live charts, scanner, risk calculator & Academy`;
    hookTag = isIt ? 'PIATTAFORMA GRATUITA' : 'FREE TRADING DESK';
    statBadge = `TRADINGVIEW LIVE · ${ctx.symbol}`;
    subtitle = isIt
      ? 'Tutto gratuito dentro APM Trading Lab per tradare con metodo'
      : isEs
        ? 'Todo gratis dentro de APM Trading Lab'
        : 'Everything inside APM Trading Lab to trade with structure';
  }

  const slides: PromoSlide[] =
    customFullSiteSlides ??
    (isIt
      ? [
          { slideNumber: 1, kicker: hookTag, heading: hook, body: subtitle },
          { slideNumber: 2, kicker: '02 · ERRORE COMUNE', heading: 'Cosa evitare prima di cliccare', body: mistakeLine },
          { slideNumber: 3, kicker: '03 · METODO APM', heading: `Struttura ${dirLabel} ${ctx.symbol} (${ctx.timeframe})`, body: proLine },
          { slideNumber: 4, kicker: '04 · GESTIONE RISCHIO', heading: 'Massimo 1% di rischio per operazione', body: 'Calcola sempre i lotti prima di aprire. Lo Stop Loss non si sposta mai contro mercato.' },
          { slideNumber: 5, kicker: '05 · DATI REALI', heading: 'Feed TradingView Live & controllo qualità', body: `Ogni scheda riporta orario CET, Entry ${ctx.entry}, SL ${ctx.stopLoss}, TP ${ctx.takeProfit} e R:R ${ctx.rrStr}.` },
          { slideNumber: 6, kicker: '06 · INIZIA ORA', heading: ctaText, body: disclaimer },
        ]
      : isEs
        ? [
            { slideNumber: 1, kicker: hookTag, heading: hook, body: subtitle },
            { slideNumber: 2, kicker: '02 · ERROR COMÚN', heading: 'Qué evitar antes de entrar', body: mistakeLine },
            { slideNumber: 3, kicker: '03 · MÉTODO APM', heading: `Estructura ${dirLabel} ${ctx.symbol} (${ctx.timeframe})`, body: proLine },
            { slideNumber: 4, kicker: '04 · RIESGO', heading: 'Máximo 1% de riesgo por operación', body: 'Calcula el lotaje exacto antes de entrar y respeta tu Stop Loss.' },
            { slideNumber: 5, kicker: '05 · DATOS REALES', heading: 'Feed TradingView Live con formato limpio', body: `Entry ${ctx.entry} · SL ${ctx.stopLoss} · TP ${ctx.takeProfit} · R:R ${ctx.rrStr}.` },
            { slideNumber: 6, kicker: '06 · ÚNETE', heading: ctaText, body: disclaimer },
          ]
        : [
            { slideNumber: 1, kicker: hookTag, heading: hook, body: subtitle },
            { slideNumber: 2, kicker: '02 · MISTAKE', heading: 'What to avoid before entering', body: mistakeLine },
            { slideNumber: 3, kicker: '03 · APM METHOD', heading: `Live ${dirLabel} ${ctx.symbol} (${ctx.timeframe})`, body: proLine },
            { slideNumber: 4, kicker: '04 · RISK RULE', heading: 'Cap risk at 1% maximum per trade', body: 'Always size positions mathematically before entry and honor your Stop Loss.' },
            { slideNumber: 5, kicker: '05 · REAL FEED', heading: 'Powered by TradingView Live data', body: `Entry ${ctx.entry} · SL ${ctx.stopLoss} · TP ${ctx.takeProfit} · R:R ${ctx.rrStr}.` },
            { slideNumber: 6, kicker: '06 · START NOW', heading: ctaText, body: disclaimer },
          ]);

  const baseBeats: PromoReelBeat[] = customFullSiteBeats ?? [
    {
      startSec: 0,
      endSec: 3,
      secondRange: '0:00 - 0:03',
      visualText: hook,
      action: subtitle,
      voiceover: chosen.vo[0],
    },
    {
      startSec: 3,
      endSec: 6,
      secondRange: '0:03 - 0:06',
      visualText: chosen.scene2Headline,
      action: proLine,
      voiceover: chosen.vo[1],
    },
    {
      startSec: 6,
      endSec: 9,
      secondRange: '0:06 - 0:09',
      visualText: chosen.scene3Headline,
      action: `Entry ${ctx.entry} · SL ${ctx.stopLoss} · TP ${ctx.takeProfit} · R:R ${ctx.rrStr}`,
      voiceover: chosen.vo[2],
    },
    {
      startSec: 9,
      endSec: 12,
      secondRange: '0:09 - 0:12',
      visualText: chosen.scene4Headline,
      action: ctaText,
      voiceover: chosen.vo[3],
    },
  ];

  const hashtags =
    customFullSiteTags ??
    (isIt
      ? [
          'APMTradingLab',
          ctx.symbol,
          'TradingItalia',
          'SalaSegnali',
          'GestioneDelRischio',
          'AnalisiTecnica',
          'ForexItalia',
          'TradingView',
        ]
      : isEs
        ? [
            'APMTradingLab',
            ctx.symbol,
            'TradingEspanol',
            'SenalesTrading',
            'GestionDeRiesgo',
            'AnalisisTecnico',
            'ForexEspanol',
            'TradingView',
          ]
        : [
            'APMTradingLab',
            ctx.symbol,
            'TradingDiscipline',
            'RiskManagement',
            'PriceAction',
            'GoldTrading',
            'ForexTrading',
            'TradingView',
          ]);

  const questionLine = isIt
    ? `Tu entreresti su questa struttura di ${ctx.symbol} o aspetteresti? Scrivilo nei commenti.`
    : isEs
      ? `¿Entrarías en esta estructura de ${ctx.symbol} o esperarías? Comenta abajo.`
      : `Would you take this ${ctx.symbol} structure or wait? Comment below.`;

  const caption =
    customFullSiteCaption ??
    [
      hook,
      '',
      `✗ ${mistakeLine}`,
      `✓ ${proLine}`,
      '',
      `▸ ${cleanTopic}`,
      `▸ ${questionLine}`,
      `▸ ${ctaText}`,
      promoGoal === 'telegram' ? '▸ https://t.me/apmtradinglab' : '',
      '',
      disclaimer,
      '',
      formatPromoHashtags(hashtags),
    ]
      .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
      .join('\n');

  const pinnedComment =
    customFullSitePinned ??
    (promoGoal === 'telegram'
      ? isIt
        ? `Link diretto Sala Segnali Telegram: t.me/apmtradinglab · Salva il video! ${questionLine}`
        : isEs
          ? `Enlace directo a Telegram: t.me/apmtradinglab · Guarda el vídeo! ${questionLine}`
          : `Direct Telegram link: t.me/apmtradinglab · Save this reel! ${questionLine}`
      : `${ctaText} · ${questionLine}`);

  const pollQuestion =
    customFullSitePoll?.q ??
    (isIt
      ? 'Usi già uno Stop Loss fisso su ogni operazione?'
      : isEs
        ? '¿Usas un Stop Loss fijo en cada operación?'
        : 'Do you set a fixed Stop Loss on every trade?');
  const pollOptions: [string, string] =
    customFullSitePoll?.opts ??
    (isIt
      ? ['Sì, sempre', 'Devo migliorare']
      : isEs
        ? ['Sí, siempre', 'Debo mejorar']
        : ['Yes, always', 'Still learning']);

  return {
    id: `promo_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    createdAtIso: new Date().toISOString(),
    language,
    format,
    promoGoal,
    themeId,
    durationSec,
    topic: cleanTopic,
    assetSymbol: ctx.symbol,
    angleId,
    tradeOutcome,
    hook,
    hookTag,
    mistakeLine,
    proLine,
    statBadge,
    subtitle,
    caption,
    pinnedComment,
    hashtags,
    ctaText,
    pollQuestion,
    pollOptions,
    disclaimer,
    audioNote: isIt
      ? 'Consiglio: aggiungi un audio trending strumentale al 10–15% su Instagram Reels / TikTok per aumentare la ritenzione.'
      : isEs
        ? 'Consejo: añade un audio instrumental trending al 10–15% en Instagram Reels / TikTok.'
        : 'Tip: layer a clean trending instrumental audio at 10–15% volume inside Instagram Reels / TikTok.',
    slides,
    reelBeats: retargetReelBeatsDuration(baseBeats, durationSec),
    aiPowered: false,
  };
}
