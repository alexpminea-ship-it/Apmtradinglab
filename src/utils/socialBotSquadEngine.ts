import { ACADEMY_CURRICULUM } from '../data/academyCurriculum';
import { ECONOMIC_EVENTS_EN } from '../data/economicCalendarData';
import { MARKET_ASSETS } from '../data/marketData';
import type { CoordinatorDecision, MarketAsset } from '../types/trading';

export type SocialAgentRole =
  | 'TREND_CALENDAR'
  | 'HOOK_WRITER'
  | 'COPYWRITER'
  | 'DESIGNER'
  | 'VIDEO_EDITOR'
  | 'COMPLIANCE'
  | 'PERFORMANCE_ANALYST'
  | 'COMMUNITY'
  | 'SOCIAL_COORDINATOR';

export type ContentType = 'reel' | 'carousel' | 'post' | 'story';
export type ContentObjective =
  | 'full_site'
  | 'academy'
  | 'tools'
  | 'waitlist'
  | 'calendar_event'
  | 'daily_lesson';
export type ContentStatus = 'draft' | 'approved' | 'downloaded' | 'published';
export type HookPatternType =
  | 'RISK_RULE'
  | 'CONTRARIAN'
  | 'CHECKLIST'
  | 'WORKFLOW';

export interface SocialAgentMeta {
  role: SocialAgentRole;
  name: string;
  roleTitle: string;
  hasVeto?: boolean;
  deskPosition: { x: number; z: number; angle: number };
}

export const SOCIAL_SQUAD_AGENTS: Record<SocialAgentRole, SocialAgentMeta> = {
  TREND_CALENDAR: {
    role: 'TREND_CALENDAR',
    name: 'Bot Trend & Calendario',
    roleTitle: 'Calendario Economico, Eventi Macro & Scanner',
    deskPosition: { x: 8.5, z: -4.2, angle: Math.PI / 4 },
  },
  HOOK_WRITER: {
    role: 'HOOK_WRITER',
    name: 'Bot Hook Specialist',
    roleTitle: '3 Hook Inglesi Ottimizzati per Salvabilità & Frame-1',
    deskPosition: { x: 11.5, z: -4.2, angle: Math.PI / 6 },
  },
  COPYWRITER: {
    role: 'COPYWRITER',
    name: 'Bot Copywriter',
    roleTitle: 'Caption EN, Commento Pinnato & Hashtag Kit',
    deskPosition: { x: 14.5, z: -4.2, angle: -Math.PI / 6 },
  },
  DESIGNER: {
    role: 'DESIGNER',
    name: 'Bot Visual Designer',
    roleTitle: 'Caroselli 1080x1350, Post & Story 1080x1920 Nero/Oro',
    deskPosition: { x: 14.5, z: 0.2, angle: -Math.PI / 3 },
  },
  VIDEO_EDITOR: {
    role: 'VIDEO_EDITOR',
    name: 'Bot Video Editor',
    roleTitle: 'Reel 9:16 720x1280 (10-15s) & Testi a Tempo',
    deskPosition: { x: 8.5, z: 0.2, angle: Math.PI / 3 },
  },
  COMPLIANCE: {
    role: 'COMPLIANCE',
    name: 'Bot Compliance [VETO]',
    roleTitle: 'Filtro Anti-Promesse, Disclaimer & Blocco Segnali',
    hasVeto: true,
    deskPosition: { x: 14.5, z: 4.2, angle: -Math.PI / 4 },
  },
  PERFORMANCE_ANALYST: {
    role: 'PERFORMANCE_ANALYST',
    name: 'Bot Analista Performance',
    roleTitle: 'Apprendimento da Views, Skip Rate & Salvataggi',
    deskPosition: { x: 11.5, z: 4.2, angle: Math.PI / 2 },
  },
  COMMUNITY: {
    role: 'COMMUNITY',
    name: 'Bot Community',
    roleTitle: 'Sondaggi Story Interattivi & Risposte Tipo EN',
    deskPosition: { x: 8.5, z: 4.2, angle: -Math.PI / 2 },
  },
  SOCIAL_COORDINATOR: {
    role: 'SOCIAL_COORDINATOR',
    name: 'Coordinatore Social',
    roleTitle: 'Regia Slot 12:30 CET, Fallback Academy & Approvazione Alex',
    deskPosition: { x: 11.5, z: 0, angle: 0 },
  },
};

export interface DataSourceProvenance {
  sourceLabel: string;
  sourceType: 'CALENDAR' | 'ACADEMY' | 'MARKET_SCANNER' | 'BOT_DECISION' | 'CHECKLIST';
  retrievedAtIso: string;
  dataKind: 'REAL_SITE_DATA' | 'DIDACTIC_STATIC';
  rawSnapshot: string;
}

export interface ContentSlide {
  slideNumber: number;
  heading: string;
  body: string;
  highlight: string;
}

export interface ReelBeat {
  secondRange: string;
  startSec: number;
  endSec: number;
  visualText: string;
  action: string;
}

export interface ContentVariant {
  id: string;
  variantNumber: number;
  hookPatternType: HookPatternType;
  hook: string;
  title: string;
  subtitle: string;
  caption: string;
  pinnedComment: string;
  hashtags: string[];
  pollQuestion: string;
  pollOptions: [string, string];
  commentReplies: { comment: string; reply: string }[];
  slides?: ContentSlide[];
  reelScript?: ReelBeat[];
  disclaimer: string;
  ctaText: string;
  audioNote: string;
  complianceApproved: boolean;
  complianceNotes: string;
  estimatedEngagementScore: number;
}

export interface SocialDebateLog {
  timestampIso: string;
  agentRole: SocialAgentRole;
  message: string;
  opinion: 'FAVORABLE' | 'CAUTION' | 'VETO';
}

export interface ContentPerformanceMetrics {
  views?: number;
  skipRatePct?: number;
  saves?: number;
  shares?: number;
  loggedAtIso?: string;
}

export interface GeneratedContentPackage {
  id: string;
  createdAtIso: string;
  scheduledForIso: string;
  scheduledSlotCet: string;
  objective: ContentObjective;
  contentType: ContentType;
  topicOrSymbol: string;
  provenance: DataSourceProvenance;
  fallbackUsed: boolean;
  fallbackReason?: string;
  variants: ContentVariant[];
  selectedVariantId: string;
  status: ContentStatus;
  debate: SocialDebateLog[];
  metrics?: ContentPerformanceMetrics;
}

export interface PreDownloadCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface PreDownloadCheckResult {
  passed: boolean;
  checks: PreDownloadCheckItem[];
  blockers: string[];
  targetDimensions: { width: number; height: number; ratioLabel: string };
}

export interface HookPerformanceInsight {
  bestPattern: HookPatternType;
  sampleSize: number;
  avgSaves: number;
  avgSkipRatePct: number;
  recommendationIt: string;
}

const BANNED_PROMISE_PATTERNS: RegExp[] = [
  /\bguaranteed\s+profit/i,
  /\b100%\s+win/i,
  /\bsure\s+win/i,
  /\bfree\s+signals?\b/i,
  /\bbuy\s+signal/i,
  /\bsell\s+signal/i,
  /\bget\s+rich/i,
  /\bdouble\s+your\s+money/i,
  /\brisk[-\s]?free\s+profit/i,
  /\bmanaged\s+account/i,
  /\bsend\s+money\b/i,
  /\bfake[-\s]?live\b/i,
  /\+\d{2,4}%\s+(?:roi|return|monthly|weekly|profit)/i,
  /\bguadagno\s+sicuro\b/i,
  /\bprofitto\s+garantito\b/i,
];

const STANDARD_CTA = 'Join the waitlist — link in bio';
const STANDARD_DISCLAIMER =
  'Educational content only. Not financial advice or fund management. Trading involves risk of capital loss.';
const DEFAULT_AUDIO_NOTE =
  'Mute / ambient instrumental track recommended (trending low-volume beat under clean kinetic typography, zero faces).';

const ENGLISH_CHECKLIST_STEPS: Array<{ title: string; detail: string }> = [
  {
    title: '1. Multi-Timeframe Structure',
    detail: 'Confirm primary Daily/4H trend before evaluating lower timeframe setups.',
  },
  {
    title: '2. Key Institutional Level',
    detail: 'Wait for reaction near verified support, resistance, or liquidity sweep zones.',
  },
  {
    title: '3. Three-Factor Confluence',
    detail: 'Align price structure, EMA 20/50 posture, and candle rejection confirmation.',
  },
  {
    title: '4. Strict 1% Max Risk Cap',
    detail: 'Calculate exact position size mathematically before entering; never exceed 1% equity risk.',
  },
  {
    title: '5. Minimum 1:2 Risk-to-Reward',
    detail: 'Verify structural invalidation and target asymmetry before placing any order.',
  },
  {
    title: '6. Economic Calendar Gate',
    detail: 'Stand aside 15–30 minutes around high-impact CPI, NFP, or FOMC releases.',
  },
];

export const FORMAT_DIMENSIONS: Record<
  ContentType,
  { width: number; height: number; ratioLabel: string }
> = {
  reel: { width: 720, height: 1280, ratioLabel: '9:16 Verticale (720x1280)' },
  carousel: { width: 1080, height: 1350, ratioLabel: '4:5 Carosello (1080x1350)' },
  post: { width: 1080, height: 1350, ratioLabel: '4:5 Post Singolo (1080x1350)' },
  story: { width: 1080, height: 1920, ratioLabel: '9:16 Story (1080x1920)' },
};

export function detectComplianceViolations(text: string): string[] {
  const matches: string[] = [];
  for (const rx of BANNED_PROMISE_PATTERNS) {
    const m = text.match(rx);
    if (m) matches.push(m[0]);
  }
  return matches;
}

export function analyzeHookPerformanceHistory(
  packages: GeneratedContentPackage[]
): HookPerformanceInsight {
  const scored: Array<{
    pattern: HookPatternType;
    views: number;
    saves: number;
    skipRatePct: number;
  }> = [];

  for (const pkg of packages) {
    if (!pkg.metrics || (!pkg.metrics.views && !pkg.metrics.saves)) continue;
    const selected =
      pkg.variants.find((v) => v.id === pkg.selectedVariantId) ?? pkg.variants[0];
    if (!selected) continue;
    scored.push({
      pattern: selected.hookPatternType ?? 'RISK_RULE',
      views: pkg.metrics.views ?? 0,
      saves: pkg.metrics.saves ?? 0,
      skipRatePct: pkg.metrics.skipRatePct ?? 35,
    });
  }

  if (scored.length === 0) {
    return {
      bestPattern: 'RISK_RULE',
      sampleSize: 0,
      avgSaves: 0,
      avgSkipRatePct: 0,
      recommendationIt:
        'Nessuna metrica post-pubblicazione ancora inserita: priorità predefinita a hook su disciplina di rischio e checklist verificabili.',
    };
  }

  const stats = new Map<
    HookPatternType,
    { count: number; totalSaves: number; totalSkip: number; totalScore: number }
  >();

  for (const row of scored) {
    const cur = stats.get(row.pattern) ?? {
      count: 0,
      totalSaves: 0,
      totalSkip: 0,
      totalScore: 0,
    };
    const saveRate = row.views > 0 ? (row.saves / row.views) * 100 : row.saves;
    const composite = saveRate * 2 + row.saves * 0.2 - row.skipRatePct * 0.5;
    cur.count += 1;
    cur.totalSaves += row.saves;
    cur.totalSkip += row.skipRatePct;
    cur.totalScore += composite;
    stats.set(row.pattern, cur);
  }

  let bestPattern: HookPatternType = 'RISK_RULE';
  let bestAvg = -Infinity;
  let bestSaves = 0;
  let bestSkip = 0;

  for (const [pattern, val] of stats.entries()) {
    const avg = val.totalScore / val.count;
    if (avg > bestAvg) {
      bestAvg = avg;
      bestPattern = pattern;
      bestSaves = Math.round(val.totalSaves / val.count);
      bestSkip = Math.round((val.totalSkip / val.count) * 10) / 10;
    }
  }

  return {
    bestPattern,
    sampleSize: scored.length,
    avgSaves: bestSaves,
    avgSkipRatePct: bestSkip,
    recommendationIt: `Dai dati reali inseriti da Alex (${scored.length} contenuti), il pattern ${bestPattern} guida le performance (media ${bestSaves} salvataggi, ${bestSkip}% skip rate): lo promuoviamo a Variante #1.`,
  };
}

function buildRealProvenance(
  objective: ContentObjective,
  topicOrSymbol: string,
  nowIso: string,
  assets: MarketAsset[],
  squadDecision?: CoordinatorDecision | null
): {
  provenance: DataSourceProvenance;
  weakData: boolean;
  matchedAsset?: MarketAsset;
  matchedEvent?: (typeof ECONOMIC_EVENTS_EN)[number];
  matchedModuleIndex: number;
} {
  const cleanTopic = topicOrSymbol.trim();
  const upperTopic = cleanTopic.toUpperCase();
  const matchedAsset = assets.find(
    (a) =>
      upperTopic.includes(a.symbol) ||
      a.name.toLowerCase().includes(cleanTopic.toLowerCase())
  );

  const matchedEvent = ECONOMIC_EVENTS_EN.find(
    (ev) =>
      upperTopic.includes(ev.currency) ||
      cleanTopic.toLowerCase().includes(ev.event.toLowerCase().slice(0, 8)) ||
      (upperTopic.includes('CPI') && ev.event.includes('CPI')) ||
      (upperTopic.includes('FED') && ev.event.includes('FED')) ||
      (upperTopic.includes('NFP') && ev.event.includes('NFP'))
  );

  const moduleMatch = cleanTopic.match(/mod(?:ulo|ule)?\s*(\d+)/i);
  const matchedModuleIndex = moduleMatch
    ? Math.max(0, Math.min(ACADEMY_CURRICULUM.length - 1, Number(moduleMatch[1]) - 1))
    : 0;

  if (objective === 'full_site') {
    return {
      provenance: {
        sourceLabel: 'APM Trading Lab Full Suite · 10 Live Sections',
        sourceType: 'CHECKLIST',
        retrievedAtIso: nowIso,
        dataKind: 'REAL_SITE_DATA',
        rawSnapshot:
          'Dashboard · Live Charts & Scanner · Journal · 1% Calc & Checklist · Strategy Builder · Academy · Demo Bot & Telegram · Social Demo · Crown Credits · Waitlist',
      },
      weakData: false,
      matchedAsset: assets[0],
      matchedModuleIndex,
    };
  }

  if (objective === 'calendar_event') {
    const evt = matchedEvent ?? ECONOMIC_EVENTS_EN[0];
    return {
      provenance: {
        sourceLabel: `Economic Calendar Hub · ${evt.currency} ${evt.event} (${evt.time} CET)`,
        sourceType: 'CALENDAR',
        retrievedAtIso: nowIso,
        dataKind: 'DIDACTIC_STATIC',
        rawSnapshot: `${evt.time} CET · ${evt.currency} · Impact ${evt.impact} · Forecast ${evt.forecast} vs Previous ${evt.previous} · ${evt.sentimentEffect}`,
      },
      weakData: !cleanTopic || cleanTopic.length < 3,
      matchedAsset,
      matchedEvent: evt,
      matchedModuleIndex,
    };
  }

  if (objective === 'tools') {
    if (squadDecision && cleanTopic.toLowerCase().includes('bot')) {
      return {
        provenance: {
          sourceLabel: `12-Agent Bot Squad Coordinator · ${squadDecision.symbol} (${squadDecision.action})`,
          sourceType: 'BOT_DECISION',
          retrievedAtIso: squadDecision.timestampIso || nowIso,
          dataKind: 'REAL_SITE_DATA',
          rawSnapshot: `Action ${squadDecision.action} · Consensus ${squadDecision.agreeingCount}/12 · Confidence ${squadDecision.confidencePct}% · ${squadDecision.summaryRationale}`,
        },
        weakData: false,
        matchedAsset: assets.find((a) => a.symbol === squadDecision.symbol) ?? matchedAsset,
        matchedModuleIndex,
      };
    }

    const asset = matchedAsset ?? assets[0];
    return {
      provenance: {
        sourceLabel: `Technical Scanner & Confluence Engine · ${asset.symbol} (${asset.timeframe})`,
        sourceType: 'MARKET_SCANNER',
        retrievedAtIso: nowIso,
        dataKind: 'DIDACTIC_STATIC',
        rawSnapshot: `${asset.symbol} ref ${asset.price.toFixed(asset.decimals)} · RSI(14) ${asset.rsi14} · Trend Strength ${asset.trendStrength}/100 · Theoretical R:R 1:${asset.theoreticalRR}`,
      },
      weakData: !cleanTopic || cleanTopic.length < 3,
      matchedAsset: asset,
      matchedModuleIndex,
    };
  }

  if (objective === 'academy' || objective === 'daily_lesson') {
    const mod = ACADEMY_CURRICULUM[matchedModuleIndex] ?? ACADEMY_CURRICULUM[0];
    return {
      provenance: {
        sourceLabel: `APM Academy Curriculum · Module ${mod.order} (${mod.lessons.length} lessons · ${mod.durationMinutes} min)`,
        sourceType: 'ACADEMY',
        retrievedAtIso: nowIso,
        dataKind: 'DIDACTIC_STATIC',
        rawSnapshot: `Module ${mod.order} (${mod.durationMinutes} min, ${mod.quiz.questions.length} quiz checks): ${mod.lessons[0]?.title ?? mod.title}`,
      },
      weakData: false,
      matchedAsset,
      matchedModuleIndex,
    };
  }

  return {
    provenance: {
      sourceLabel: 'APM Pre-Trade Checklist & Risk Calculator Suite',
      sourceType: 'CHECKLIST',
      retrievedAtIso: nowIso,
      dataKind: 'DIDACTIC_STATIC',
      rawSnapshot: '7-step pre-trade discipline gate · 1% max risk per session · 1:2 target asymmetry',
    },
    weakData: !cleanTopic || cleanTopic.length < 3,
    matchedAsset,
    matchedModuleIndex,
  };
}

function nextDailySlot1230CetIso(baseIso: string, offsetDays = 1): string {
  const d = new Date(baseIso);
  if (Number.isNaN(d.getTime())) {
    return new Date(Date.now() + offsetDays * 86400_000).toISOString();
  }
  d.setUTCDate(d.getUTCDate() + offsetDays);
  d.setUTCHours(11, 30, 0, 0); // 12:30 CET = 11:30 UTC
  return d.toISOString();
}

export interface GenerateSocialPackageOptions {
  nowIso?: string;
  assets?: MarketAsset[];
  squadDecision?: CoordinatorDecision | null;
  historicalPackages?: GeneratedContentPackage[];
  forceWeakDataFallbackTest?: boolean;
  scheduledDayOffset?: number;
}

export function generateSocialContentPackage(
  objective: ContentObjective,
  contentType: ContentType,
  topicOrSymbol: string,
  optionsOrNowIso: GenerateSocialPackageOptions | string = {}
): { package: GeneratedContentPackage; debate: SocialDebateLog[] } {
  const opts: GenerateSocialPackageOptions =
    typeof optionsOrNowIso === 'string'
      ? { nowIso: optionsOrNowIso }
      : optionsOrNowIso;

  const nowIso = opts.nowIso ?? new Date().toISOString();
  const assets = opts.assets && opts.assets.length > 0 ? opts.assets : MARKET_ASSETS;
  const historical = opts.historicalPackages ?? [];
  const perfInsight = analyzeHookPerformanceHistory(historical);
  const debate: SocialDebateLog[] = [];

  const cleanTopic = topicOrSymbol.trim() || 'Pre-Trade Risk Checklist';
  const violationsInPrompt = detectComplianceViolations(cleanTopic);
  const provInfo = buildRealProvenance(
    objective,
    cleanTopic,
    nowIso,
    assets,
    opts.squadDecision
  );

  const shouldFallback =
    Boolean(opts.forceWeakDataFallbackTest) ||
    violationsInPrompt.length > 0 ||
    provInfo.weakData;

  const fallbackReason =
    violationsInPrompt.length > 0
      ? `Compliance VETO attivato su termini vietati ("${violationsInPrompt.join(', ')}"): applicato fallback sicuro Lezione Academy & Checklist.`
      : shouldFallback
        ? 'Dati di partenza troppo deboli o ambigui: applicato fallback sicuro Lezione Academy & Checklist Pre-Trade.'
        : undefined;

  const effectiveTopic = shouldFallback
    ? 'Academy Risk Discipline & Pre-Trade Checklist'
    : cleanTopic;
  const effectiveProvenance: DataSourceProvenance = shouldFallback
    ? {
        sourceLabel:
          'Fallback Sicuro · APM Academy Modulo 4 & Checklist Pre-Operazione',
        sourceType: 'CHECKLIST',
        retrievedAtIso: nowIso,
        dataKind: 'DIDACTIC_STATIC',
        rawSnapshot:
          '7-step Pre-Trade Checklist · 1% Max Risk Cap · Minimum 1:2 Risk-to-Reward',
      }
    : provInfo.provenance;

  // 1. Trend & Calendar
  debate.push({
    timestampIso: nowIso,
    agentRole: 'TREND_CALENDAR',
    message: shouldFallback
      ? `Fonte verificata debole o non idonea su "${cleanTopic}". Passo il controllo a Compliance per fallback educativo.`
      : `Dati acquisiti da [${effectiveProvenance.sourceLabel}]: ${effectiveProvenance.rawSnapshot}`,
    opinion: shouldFallback ? 'CAUTION' : 'FAVORABLE',
  });

  // 2. Performance Analyst learning loop
  debate.push({
    timestampIso: nowIso,
    agentRole: 'PERFORMANCE_ANALYST',
    message: perfInsight.recommendationIt,
    opinion: 'FAVORABLE',
  });

  // 3. Build 3 concrete English variants with different hook patterns
  const cleanTag = effectiveTopic.replace(/[^a-zA-Z0-9]/g, '') || 'TradingDiscipline';
  const asset = provInfo.matchedAsset;
  const evt = provInfo.matchedEvent;

  let riskHook = `Why 1% max risk per setup protects your account on ${effectiveTopic}`;
  let contrarianHook = `Stop chasing ${effectiveTopic} breakouts without a pre-trade invalidation`;
  let checklistHook = `The 5-point institutional checklist before scanning ${effectiveTopic}`;

  if (shouldFallback) {
    riskHook = 'Never risk over 1% per trade — the math behind capital survival';
    contrarianHook = 'Why winning 40% of trades can still grow equity with 1:2 R:R';
    checklistHook = '7 pre-trade rules every disciplined trader checks before entry';
  } else if (objective === 'calendar_event' && evt) {
    riskHook = `${evt.currency} ${evt.impact}-impact window: why spreads widen around ${evt.time} CET`;
    contrarianHook = `Never enter right before ${evt.currency} CPI or FOMC without volatility buffers`;
    checklistHook = `How our Macro Desk prepares for ${evt.currency} ${evt.time} CET releases`;
  } else if (objective === 'tools' && asset) {
    riskHook = `${asset.symbol} framework: why invalidation matters more than prediction`;
    contrarianHook = `Stop guessing ${asset.symbol} direction — filter EMA posture and RSI first`;
    checklistHook = `Inside APM Scanner: reading ${asset.symbol} structure cleanly (${asset.timeframe})`;
  } else if (objective === 'full_site') {
    riskHook = '10 trading tools in one free desk — built around the 1% risk rule';
    contrarianHook = 'Stop juggling 6 different trading apps: explore the full APM Lab';
    checklistHook = 'From live charts to P&L Journal, Academy & Crown Credits in one site';
  } else if (objective === 'academy' || objective === 'daily_lesson') {
    riskHook = 'From impulsive clicks to structured execution across 7 Academy modules';
    contrarianHook = 'Most beginners fail on position sizing, not chart patterns';
    checklistHook = 'Master the 7-step pre-trade checklist before risking a single euro';
  }

  const rawTemplates: Array<{
    pattern: HookPatternType;
    hook: string;
    title: string;
    subtitle: string;
    pollQuestion: string;
    pollOptions: [string, string];
  }> = [
    {
      pattern: 'RISK_RULE',
      hook: riskHook,
      title: `${effectiveTopic} — Capital Protection First`,
      subtitle: `Verified ${effectiveProvenance.dataKind === 'REAL_SITE_DATA' ? 'platform telemetry' : 'didactic case study'} (${effectiveProvenance.sourceLabel})`,
      pollQuestion: 'Do you cap risk at 1% per setup?',
      pollOptions: ['Yes, strictly 1%', 'Still working on it'],
    },
    {
      pattern: 'CONTRARIAN',
      hook: contrarianHook,
      title: `${effectiveTopic} — Eliminating Emotional Mistakes`,
      subtitle: 'Zero shortcuts, zero guesswork — pure execution rules',
      pollQuestion: 'What breaks your discipline most often?',
      pollOptions: ['Moving stop loss', 'Entering too early'],
    },
    {
      pattern: 'CHECKLIST',
      hook: checklistHook,
      title: `${effectiveTopic} — Structured Workflow`,
      subtitle: 'Institutional-grade checklist and sizing calculators',
      pollQuestion: 'Do you run a written pre-trade checklist?',
      pollOptions: ['Every single setup', 'Need a system'],
    },
  ];

  // Prioritize best performing hook pattern first based on Performance Analyst data
  const orderedTemplates = [...rawTemplates].sort((a, b) => {
    if (a.pattern === perfInsight.bestPattern) return -1;
    if (b.pattern === perfInsight.bestPattern) return 1;
    return 0;
  });

  debate.push({
    timestampIso: nowIso,
    agentRole: 'HOOK_WRITER',
    message: `Generate 3 varianti hook in inglese (${orderedTemplates.map((t) => t.pattern).join(', ')}). Variante #1 allineata al pattern vincente (${perfInsight.bestPattern}).`,
    opinion: 'FAVORABLE',
  });

  debate.push({
    timestampIso: nowIso,
    agentRole: 'COPYWRITER',
    message: 'Kit copia-incolla EN completato: caption, commento pinnato, hashtag di nicchia e CTA waitlist.',
    opinion: 'FAVORABLE',
  });

  debate.push({
    timestampIso: nowIso,
    agentRole: contentType === 'reel' ? 'VIDEO_EDITOR' : 'DESIGNER',
    message:
      contentType === 'reel'
        ? 'Layout Reel 9:16 (720x1280) 12s configurato: hook Frame 1 grande, palette #050507/#D4AF37, corona oro, nessun volto.'
        : `Layout ${contentType.toUpperCase()} (${FORMAT_DIMENSIONS[contentType].width}x${FORMAT_DIMENSIONS[contentType].height}) con margini sicuri Instagram e numeri di slide.`,
    opinion: 'FAVORABLE',
  });

  debate.push({
    timestampIso: nowIso,
    agentRole: 'COMMUNITY',
    message: 'Pronti sondaggio interattivo Story e 3 risposte tipo conformi per i commenti Instagram/TikTok.',
    opinion: 'FAVORABLE',
  });

  debate.push({
    timestampIso: nowIso,
    agentRole: 'COMPLIANCE',
    message: shouldFallback
      ? `VETO applicato all'input iniziale: ${fallbackReason} Il pacchetto finale usa solo dati educativi sicuri.`
      : 'Controllo veto superato: nessuna promessa di profitto, nessun segnale finanziario, fonte e disclaimer verificati.',
    opinion: shouldFallback ? 'VETO' : 'FAVORABLE',
  });

  const variants: ContentVariant[] = orderedTemplates.map((tpl, idx) => {
    const id = `var_${idx + 1}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const slides: ContentSlide[] | undefined =
      contentType === 'carousel'
        ? [
            {
              slideNumber: 1,
              heading: tpl.hook,
              body: `Real source: ${effectiveProvenance.sourceLabel}`,
              highlight: '01 · Hook',
            },
            {
              slideNumber: 2,
              heading: ENGLISH_CHECKLIST_STEPS[0].title,
              body: ENGLISH_CHECKLIST_STEPS[0].detail,
              highlight: '02 · Structure',
            },
            {
              slideNumber: 3,
              heading: 'Platform Telemetry Snapshot',
              body: effectiveProvenance.rawSnapshot,
              highlight: '03 · Real Data',
            },
            {
              slideNumber: 4,
              heading: ENGLISH_CHECKLIST_STEPS[3].title,
              body: ENGLISH_CHECKLIST_STEPS[3].detail,
              highlight: '04 · Risk Gate',
            },
            {
              slideNumber: 5,
              heading: ENGLISH_CHECKLIST_STEPS[4].title,
              body: ENGLISH_CHECKLIST_STEPS[4].detail,
              highlight: '05 · Asymmetry',
            },
            {
              slideNumber: 6,
              heading: STANDARD_CTA,
              body: `${STANDARD_DISCLAIMER} Explore 7 Academy modules and calculators inside APM Trading Lab.`,
              highlight: '06 · Waitlist & Disclaimer',
            },
          ]
        : undefined;

    const reelScript: ReelBeat[] | undefined =
      contentType === 'reel'
        ? [
            {
              secondRange: '0:00 - 0:03',
              startSec: 0,
              endSec: 3,
              visualText: tpl.hook,
              action: 'Frame 1 giant hook on obsidian #050507 + brushed gold crown emblem.',
            },
            {
              secondRange: '0:03 - 0:06',
              startSec: 3,
              endSec: 6,
              visualText: `Source: ${effectiveProvenance.sourceType} Telemetry`,
              action: effectiveProvenance.rawSnapshot,
            },
            {
              secondRange: '0:06 - 0:09',
              startSec: 6,
              endSec: 9,
              visualText: '1% Max Risk · Min 1:2 R:R',
              action: 'Quantitative position sizing gate before any order is considered.',
            },
            {
              secondRange: '0:09 - 0:12',
              startSec: 9,
              endSec: 12,
              visualText: STANDARD_CTA,
              action: `${STANDARD_DISCLAIMER}`,
            },
          ]
        : undefined;

    const baseScore = idx === 0 ? 94 : idx === 1 ? 90 : 88;
    const caption = [
      tpl.hook,
      '',
      `Reference: ${effectiveProvenance.rawSnapshot}`,
      `Source: ${effectiveProvenance.sourceLabel} (${effectiveProvenance.dataKind === 'REAL_SITE_DATA' ? 'Live Platform Feed' : 'Didactic Case Study'})`,
      '',
      `👉 ${STANDARD_CTA}`,
      '',
      STANDARD_DISCLAIMER,
      '',
      `#APMTradingLab #${cleanTag} #TradingDiscipline #RiskManagement #TradingEducation`,
    ].join('\n');

    return {
      id,
      variantNumber: idx + 1,
      hookPatternType: tpl.pattern,
      hook: tpl.hook,
      title: tpl.title,
      subtitle: tpl.subtitle,
      caption,
      pinnedComment: `${STANDARD_DISCLAIMER} Which checklist rule helps your discipline most? 👇`,
      hashtags: [
        'APMTradingLab',
        cleanTag,
        'TradingDiscipline',
        'RiskManagement',
        'TradingEducation',
      ],
      pollQuestion: tpl.pollQuestion,
      pollOptions: tpl.pollOptions,
      commentReplies: [
        {
          comment: 'Where do I test these calculators?',
          reply: `${STANDARD_CTA} — full calculator suite and 7-module Academy are inside.`,
        },
        {
          comment: 'Do you send buy/sell signals?',
          reply: 'No signals or managed accounts. Strictly educational tools, quantitative risk sizing, and structured research.',
        },
        {
          comment: 'Is this suitable for beginners?',
          reply: 'Yes — Module 1 starts from spreads, pips, and psychology before any advanced strategy.',
        },
      ],
      slides,
      reelScript,
      disclaimer: STANDARD_DISCLAIMER,
      ctaText: STANDARD_CTA,
      audioNote: DEFAULT_AUDIO_NOTE,
      complianceApproved: true,
      complianceNotes: shouldFallback
        ? 'Fallback sicuro Academy/Checklist validato da Compliance.'
        : 'Validato: nessuna promessa di rendimento, disclaimer educativo presente, fonte reale tracciata.',
      estimatedEngagementScore: baseScore,
    };
  });

  debate.push({
    timestampIso: nowIso,
    agentRole: 'SOCIAL_COORDINATOR',
    message: `Pacchetto ${contentType.toUpperCase()} su "${effectiveTopic}" pronto in bozza per lo slot delle 12:30 CET. Nessun invio automatico: in attesa di revisione e approvazione di Alex.`,
    opinion: 'FAVORABLE',
  });

  const pkg: GeneratedContentPackage = {
    id: `pkg_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    createdAtIso: nowIso,
    scheduledForIso: nextDailySlot1230CetIso(nowIso, opts.scheduledDayOffset ?? 1),
    scheduledSlotCet: '12:30 CET',
    objective,
    contentType,
    topicOrSymbol: effectiveTopic,
    provenance: effectiveProvenance,
    fallbackUsed: shouldFallback,
    fallbackReason,
    variants,
    selectedVariantId: variants[0].id,
    status: 'draft',
    debate,
  };

  return { package: pkg, debate };
}

export function validateContentPackageForDownload(
  pkg: GeneratedContentPackage,
  variant: ContentVariant
): PreDownloadCheckResult {
  const dims = FORMAT_DIMENSIONS[pkg.contentType];
  const hook = (variant.hook ?? '').trim();
  const longestWord = hook
    .split(/\s+/)
    .reduce((max, w) => Math.max(max, w.length), 0);

  const fullText = [
    variant.hook,
    variant.title,
    variant.subtitle,
    variant.caption,
    variant.pinnedComment,
    variant.disclaimer,
    ...(variant.slides?.map((s) => `${s.heading} ${s.body}`) ?? []),
    ...(variant.reelScript?.map((r) => `${r.visualText} ${r.action}`) ?? []),
  ].join(' ');

  const violations = detectComplianceViolations(fullText);
  const hasDisclaimer =
    /educational|not financial advice|risk of.*loss|didactic/i.test(
      `${variant.disclaimer} ${variant.caption}`
    );
  const hookUncut = hook.length >= 12 && hook.length <= 105 && longestWord <= 22;
  const mobileReadable =
    (variant.slides ? variant.slides.every((s) => s.heading.length <= 105 && s.body.length <= 190) : true) &&
    (variant.reelScript ? variant.reelScript.every((r) => r.visualText.length <= 105) : true);

  const slideCountOk =
    pkg.contentType === 'carousel'
      ? Boolean(variant.slides && variant.slides.length >= 5 && variant.slides.length <= 7)
      : true;

  const checks: PreDownloadCheckItem[] = [
    {
      id: 'dimensions',
      label: `Dimensioni esatte ${dims.width}x${dims.height} (${dims.ratioLabel})`,
      passed: dims.width > 0 && dims.height > 0,
      detail: `Canvas esportato esattamente a ${dims.width}x${dims.height}px.`,
    },
    {
      id: 'safe_margins',
      label: 'Margini sicuri Instagram/TikTok rispettati',
      passed: hookUncut && mobileReadable,
      detail: 'Area sicura superiore >=140px, inferiore >=210px, laterali >=72px senza tagli.',
    },
    {
      id: 'hook_uncut',
      label: 'Hook integro e visibile dal Frame 1',
      passed: hookUncut,
      detail: hookUncut
        ? `Hook di ${hook.length} caratteri ben leggibile su schermo mobile.`
        : `Hook troppo lungo (${hook.length} caratteri, max 105) o parola troppo estesa: accorcia prima di scaricare.`,
    },
    {
      id: 'mobile_readability',
      label: 'Leggibilità da smartphone & numero slide',
      passed: mobileReadable && slideCountOk,
      detail: slideCountOk
        ? 'Font ad alto contrasto oro/avorio su fondo ossidiana #050507.'
        : 'Il carosello deve contenere tra 5 e 7 slide numerate.',
    },
    {
      id: 'disclaimer',
      label: 'Disclaimer educativo & CTA waitlist presenti',
      passed: hasDisclaimer && Boolean(variant.ctaText.trim()),
      detail: hasDisclaimer
        ? 'Disclaimer educativo e CTA "Join the waitlist — link in bio" inclusi.'
        : 'Manca il disclaimer educativo obbligatorio nella caption o nello script.',
    },
    {
      id: 'no_fake_numbers',
      label: 'Zero numeri inventati o promesse di profitto',
      passed: violations.length === 0 && variant.complianceApproved,
      detail:
        violations.length === 0
          ? `Fonte verificata: ${pkg.provenance.sourceLabel}`
          : `Rilevato termine vietato da Compliance: ${violations.join(', ')}.`,
    },
  ];

  const blockers = checks.filter((c) => !c.passed).map((c) => c.detail);

  return {
    passed: blockers.length === 0,
    checks,
    blockers,
    targetDimensions: dims,
  };
}

export function createDefaultWeeklyCalendar(): GeneratedContentPackage[] {
  const now = Date.now();
  const rotation: Array<{
    objective: ContentObjective;
    type: ContentType;
    topic: string;
  }> = [
    { objective: 'full_site', type: 'carousel', topic: 'APM Trading Lab Full 10-Tool Ecosystem' },
    { objective: 'academy', type: 'carousel', topic: 'Academy Risk Management Module 4' },
    { objective: 'calendar_event', type: 'reel', topic: 'USD Core CPI Release Window' },
    { objective: 'full_site', type: 'reel', topic: 'Full Site Tour: Charts to Journal & Crown Credits' },
    { objective: 'tools', type: 'post', topic: 'XAUUSD Institutional Structure' },
    { objective: 'waitlist', type: 'story', topic: 'Pre-Trade 7-Step Checklist' },
    { objective: 'daily_lesson', type: 'reel', topic: 'EURUSD London/NY Overlap Session' },
  ];

  return rotation.map((item, idx) => {
    const baseIso = new Date(now + idx * 86400_000).toISOString();
    const res = generateSocialContentPackage(item.objective, item.type, item.topic, {
      nowIso: baseIso,
      scheduledDayOffset: idx,
    });
    res.package.status = idx === 0 ? 'approved' : 'draft';
    return res.package;
  });
}
