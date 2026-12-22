import { GoogleGenAI } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { verifyAuthenticatedFirebaseUser } from './botAccessVerifier.ts';

export type SocialLanguage = 'it' | 'en' | 'es';
export type SocialFormat = 'reel' | 'carousel' | 'post' | 'story';
export type SocialPromoGoal = 'full_site' | 'telegram' | 'website' | 'fptrading' | 'instagram';

export interface SocialCopyRequest {
  language: SocialLanguage;
  format: SocialFormat;
  promoGoal: SocialPromoGoal;
  topic: string;
  assetSymbol?: string;
  livePrice?: number;
  changePct?: number;
  durationSec?: number;
}

export interface GeneratedSocialSlide {
  slideNumber: number;
  kicker: string;
  heading: string;
  body: string;
}

export interface GeneratedReelBeat {
  startSec: number;
  endSec: number;
  secondRange: string;
  visualText: string;
  action: string;
  voiceover: string;
}

export interface GeneratedPlatformPack {
  title?: string;
  caption: string;
  pinnedComment: string;
  hashtags: string[];
  disclaimer: string;
  threadReply?: string;
}

export interface GeneratedSocialCopy {
  hook: string;
  hookTag?: string;
  mistakeLine?: string;
  proLine?: string;
  statBadge?: string;
  subtitle: string;
  caption: string;
  pinnedComment: string;
  hashtags: string[];
  ctaText: string;
  pollQuestion: string;
  pollOptions: [string, string];
  disclaimer: string;
  slides: GeneratedSocialSlide[];
  reelBeats: GeneratedReelBeat[];
  audioNote: string;
  platformPacks: {
    instagram: GeneratedPlatformPack;
    tiktok: GeneratedPlatformPack;
    youtube: GeneratedPlatformPack;
    x: GeneratedPlatformPack;
  };
  source: 'gemini' | 'local';
}

const VALID_LANGS = new Set<SocialLanguage>(['it', 'en', 'es']);
const VALID_FORMATS = new Set<SocialFormat>(['reel', 'carousel', 'post', 'story']);
const VALID_GOALS = new Set<SocialPromoGoal>([
  'full_site',
  'telegram',
  'website',
  'fptrading',
  'instagram',
]);

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_CALLS = 18;
const userBuckets = new Map<string, number[]>();

const BANNED_CLAIM_REGEX =
  /\b(100%\s*win|guaranteed\s*profit|profitto\s*garantito|guadagno\s*sicuro|guadagni\s*garantiti|double\s*your\s*money|raddoppia\s*i\s*soldi|get\s*rich|diventa\s*ricco|soldi\s*facili|zero\s*rischio|senza\s*rischi|risk[-\s]?free|managed\s*account|rendimento\s*fisso|300\s*€|€\s*300)\b/i;

const PLATFORM_PACK_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    caption: { type: 'string' },
    pinnedComment: { type: 'string' },
    hashtags: { type: 'array', items: { type: 'string' } },
    disclaimer: { type: 'string' },
    threadReply: { type: 'string' },
  },
  required: ['caption', 'pinnedComment', 'hashtags', 'disclaimer'],
} as const;

const COPY_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    hook: { type: 'string' },
    hookTag: { type: 'string' },
    mistakeLine: { type: 'string' },
    proLine: { type: 'string' },
    statBadge: { type: 'string' },
    subtitle: { type: 'string' },
    caption: { type: 'string' },
    pinnedComment: { type: 'string' },
    hashtags: {
      type: 'array',
      items: { type: 'string' },
    },
    ctaText: { type: 'string' },
    pollQuestion: { type: 'string' },
    pollOptions: {
      type: 'array',
      items: { type: 'string' },
    },
    disclaimer: { type: 'string' },
    audioNote: { type: 'string' },
    slides: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kicker: { type: 'string' },
          heading: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['kicker', 'heading', 'body'],
      },
    },
    reelBeats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          visualText: { type: 'string' },
          action: { type: 'string' },
          voiceover: { type: 'string' },
        },
        required: ['visualText', 'action', 'voiceover'],
      },
    },
    platformPacks: {
      type: 'object',
      properties: {
        instagram: PLATFORM_PACK_SCHEMA,
        tiktok: PLATFORM_PACK_SCHEMA,
        youtube: PLATFORM_PACK_SCHEMA,
        x: PLATFORM_PACK_SCHEMA,
      },
      required: ['instagram', 'tiktok', 'youtube', 'x'],
    },
  },
  required: [
    'hook',
    'hookTag',
    'mistakeLine',
    'proLine',
    'statBadge',
    'subtitle',
    'caption',
    'pinnedComment',
    'hashtags',
    'ctaText',
    'pollQuestion',
    'pollOptions',
    'disclaimer',
    'audioNote',
    'slides',
    'reelBeats',
    'platformPacks',
  ],
} as const;

function cleanGeminiApiKey(raw: string | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/^['"]|['"]$/g, '');
}

function clampText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trim()}…` : cleaned;
}

function clampMultiline(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 1).trim()}…` : cleaned;
}

export function normalizeSocialCopyRequest(body: unknown): SocialCopyRequest | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;
  const language = VALID_LANGS.has(raw.language as SocialLanguage)
    ? (raw.language as SocialLanguage)
    : 'it';
  const format = VALID_FORMATS.has(raw.format as SocialFormat)
    ? (raw.format as SocialFormat)
    : 'reel';
  const promoGoal = VALID_GOALS.has(raw.promoGoal as SocialPromoGoal)
    ? (raw.promoGoal as SocialPromoGoal)
    : 'telegram';
  const topic = clampText(raw.topic, 180);
  if (topic.length < 3) return null;

  const rawSymbol = typeof raw.assetSymbol === 'string' ? raw.assetSymbol.trim().toUpperCase() : '';
  const assetSymbol = /^[A-Z0-9._-]{2,15}$/.test(rawSymbol) ? rawSymbol : undefined;
  const livePrice =
    typeof raw.livePrice === 'number' && Number.isFinite(raw.livePrice) && raw.livePrice > 0
      ? raw.livePrice
      : undefined;
  const changePct =
    typeof raw.changePct === 'number' && Number.isFinite(raw.changePct)
      ? Math.max(-99, Math.min(99, raw.changePct))
      : undefined;
  const durationSec =
    raw.durationSec === 8 || raw.durationSec === 12 || raw.durationSec === 15
      ? raw.durationSec
      : 12;

  return {
    language,
    format,
    promoGoal,
    topic,
    assetSymbol,
    livePrice,
    changePct,
    durationSec,
  };
}

export function formatSecondRange(startSec: number, endSec: number): string {
  const fmt = (s: number) => `0:${String(Math.max(0, Math.round(s))).padStart(2, '0')}`;
  return `${fmt(startSec)} - ${fmt(endSec)}`;
}

export function sanitizeGeneratedSocialCopy(
  parsed: Record<string, unknown>,
  req: SocialCopyRequest
): GeneratedSocialCopy {
  const defaultCta =
    req.promoGoal === 'full_site'
      ? req.language === 'en'
        ? 'Explore apm-trading-lab.ai.studio'
        : req.language === 'es'
          ? 'Explora apm-trading-lab.ai.studio'
          : 'Scopri apm-trading-lab.ai.studio'
      : req.promoGoal === 'telegram'
        ? req.language === 'en'
          ? 'Join Telegram @apmtradinglab'
          : req.language === 'es'
            ? 'Únete a Telegram @apmtradinglab'
            : 'Entra su Telegram @apmtradinglab'
        : req.promoGoal === 'fptrading'
          ? req.language === 'en'
            ? 'Register on FP Trading — priority list'
            : req.language === 'es'
              ? 'Regístrate en FP Trading — acceso prioritario'
              : 'Registrati su FP Trading — lista prioritaria'
          : req.promoGoal === 'website'
            ? req.language === 'en'
              ? 'Open APM Trading Lab — link in bio'
              : req.language === 'es'
                ? 'Abre APM Trading Lab — enlace en bio'
                : 'Prova gli strumenti APM — link in bio'
            : req.language === 'en'
              ? 'Follow & save for daily setups'
              : req.language === 'es'
                ? 'Síguenos y guarda el post'
                : 'Segui il profilo e salva il post';

  const defaultDisclaimer =
    req.language === 'en'
      ? 'Educational content only. Not financial advice. Trading involves risk of loss.'
      : req.language === 'es'
        ? 'Solo contenido educativo. No es asesoramiento financiero. Operar conlleva riesgos.'
        : 'Contenuto educativo e informativo. Non è consulenza finanziaria. Il trading comporta rischi.';

  const replaceDomain = (text: string): string =>
    text
      .replace(/https?:\/\/(?:www\.)?apmtradinglab\.com/gi, 'https://apm-trading-lab.ai.studio')
      .replace(/(?<!@)\b(?:www\.)?apmtradinglab\.com\b/gi, (match) =>
        match === match.toUpperCase() ? 'APM-TRADING-LAB.AI.STUDIO' : 'apm-trading-lab.ai.studio'
      );

  const scrubUnsafe = (text: string, fallback: string): string =>
    replaceDomain(BANNED_CLAIM_REGEX.test(text) ? fallback : text);

  const hook = scrubUnsafe(
    clampText(parsed.hook, 95, req.topic),
    req.topic.slice(0, 90)
  );
  const hookTag = scrubUnsafe(
    clampText(
      parsed.hookTag,
      40,
      `${req.assetSymbol || 'APM'} · ${req.language === 'en' ? 'STOP 3 SEC' : req.language === 'es' ? 'PARA 3 SEG' : 'FERMATI 3 SECONDI'}`
    ),
    `${req.assetSymbol || 'APM'} · FOCUS`
  );
  const mistakeLine = scrubUnsafe(
    clampText(
      parsed.mistakeLine,
      110,
      req.language === 'en'
        ? 'Entering without Stop Loss or clear invalidation'
        : req.language === 'es'
          ? 'Entrar sin Stop Loss ni nivel claro'
          : 'Entrare senza Stop Loss né livello chiaro'
    ),
    'Entrare senza piano'
  );
  const proLine = scrubUnsafe(
    clampText(
      parsed.proLine,
      110,
      req.language === 'en'
        ? 'Defined Entry, Stop Loss and max 1% risk per trade'
        : req.language === 'es'
          ? 'Entry, Stop Loss y riesgo máximo 1% por operación'
          : 'Entry, Stop Loss e rischio massimo 1% per operazione'
    ),
    'Rischio massimo 1%'
  );
  const statBadge = scrubUnsafe(
    clampText(parsed.statBadge, 44, `${req.assetSymbol || 'LIVE'} · MAX 1% RISCHIO`),
    'MAX 1% RISCHIO'
  );
  const subtitle = scrubUnsafe(
    clampText(parsed.subtitle, 150, defaultCta),
    defaultCta
  );
  const caption = scrubUnsafe(
    clampMultiline(parsed.caption, 1400, `${hook}\n\n${defaultCta}\n\n${defaultDisclaimer}`),
    `${hook}\n\n${defaultCta}\n\n${defaultDisclaimer}`
  );
  const pinnedComment = scrubUnsafe(
    clampText(parsed.pinnedComment, 240, `${defaultCta} · ${defaultDisclaimer}`),
    `${defaultCta}`
  );
  const ctaText = scrubUnsafe(clampText(parsed.ctaText, 52, defaultCta), defaultCta);
  const disclaimer = clampText(parsed.disclaimer, 180, defaultDisclaimer);
  const audioNote = clampText(
    parsed.audioNote,
    180,
    req.language === 'en'
      ? 'Use clean instrumental ambient audio at low volume under crisp captions.'
      : 'Usa una base strumentale pulita e discreta sotto le animazioni testuali.'
  );

  const rawTags = Array.isArray(parsed.hashtags) ? parsed.hashtags : [];
  const hashtags = Array.from(
    new Set(
      rawTags
        .map((t) =>
          typeof t === 'string'
            ? t.replace(/^#+/, '').replace(/[^a-zA-Z0-9À-ÿ_]/g, '').slice(0, 28)
            : ''
        )
        .filter((t) => t.length >= 2)
    )
  ).slice(0, 10);
  if (hashtags.length === 0) {
    hashtags.push('APMTradingLab', 'TradingItalia', 'AnalisiTecnica', 'GestioneDelRischio');
  }

  const rawPollOpts = Array.isArray(parsed.pollOptions) ? parsed.pollOptions : [];
  const pollOptions: [string, string] = [
    clampText(rawPollOpts[0], 26, req.language === 'en' ? 'Yes, always' : 'Sì, sempre'),
    clampText(rawPollOpts[1], 26, req.language === 'en' ? 'Working on it' : 'Ci sto lavorando'),
  ];
  const pollQuestion = clampText(
    parsed.pollQuestion,
    80,
    req.language === 'en'
      ? 'Do you follow a written trading plan?'
      : 'Segui un piano di trading scritto?'
  );

  const rawSlides = Array.isArray(parsed.slides) ? parsed.slides : [];
  const slides: GeneratedSocialSlide[] = rawSlides
    .slice(0, 6)
    .map((item, idx) => {
      const s = (item ?? {}) as Record<string, unknown>;
      return {
        slideNumber: idx + 1,
        kicker: clampText(s.kicker, 34, `0${idx + 1} · APM`),
        heading: scrubUnsafe(clampText(s.heading, 90, hook), hook),
        body: scrubUnsafe(clampText(s.body, 175, subtitle), subtitle),
      };
    });

  const duration = req.durationSec ?? 12;
  const beatCount = 4;
  const stepSec = duration / beatCount;
  const rawBeats = Array.isArray(parsed.reelBeats) ? parsed.reelBeats : [];
  const reelBeats: GeneratedReelBeat[] = Array.from({ length: beatCount }, (_, idx) => {
    const b = (rawBeats[idx] ?? {}) as Record<string, unknown>;
    const startSec = Number((idx * stepSec).toFixed(1));
    const endSec = Number(((idx + 1) * stepSec).toFixed(1));
    return {
      startSec,
      endSec,
      secondRange: formatSecondRange(startSec, endSec),
      visualText: scrubUnsafe(
        clampText(b.visualText, 90, idx === 0 ? hook : idx === beatCount - 1 ? ctaText : subtitle),
        idx === 0 ? hook : ctaText
      ),
      action: scrubUnsafe(clampText(b.action, 150, subtitle), subtitle),
      voiceover: scrubUnsafe(clampText(b.voiceover, 180, ''), ''),
    };
  });

  const sanitizeTags = (arr: unknown, limit: number, fallbackTags: string[]): string[] => {
    const clean = Array.from(
      new Set(
        (Array.isArray(arr) ? arr : [])
          .map((t) =>
            typeof t === 'string'
              ? t.replace(/^#+/, '').replace(/[^a-zA-Z0-9À-ÿ_]/g, '').slice(0, 28)
              : ''
          )
          .filter((t) => t.length >= 2)
      )
    ).slice(0, limit);
    return clean.length > 0 ? clean : fallbackTags.slice(0, limit);
  };

  const rawPacks =
    parsed.platformPacks && typeof parsed.platformPacks === 'object'
      ? (parsed.platformPacks as Record<string, Record<string, unknown>>)
      : {};

  const igRaw = rawPacks.instagram ?? {};
  const ttRaw = rawPacks.tiktok ?? {};
  const ytRaw = rawPacks.youtube ?? {};
  const xRaw = rawPacks.x ?? {};

  const igPack: GeneratedPlatformPack = {
    caption: scrubUnsafe(clampMultiline(igRaw.caption, 2100, caption), caption),
    pinnedComment: scrubUnsafe(clampText(igRaw.pinnedComment, 260, pinnedComment), pinnedComment),
    hashtags: sanitizeTags(igRaw.hashtags, 8, hashtags),
    disclaimer: clampText(igRaw.disclaimer, 220, defaultDisclaimer),
  };

  const ttFallbackTags = hashtags.slice(0, 5);
  const ttPack: GeneratedPlatformPack = {
    caption: scrubUnsafe(
      clampMultiline(ttRaw.caption, 2000, `${hook}\n${subtitle}\n${defaultDisclaimer}`),
      `${hook}\n${defaultDisclaimer}`
    ),
    pinnedComment: scrubUnsafe(clampText(ttRaw.pinnedComment, 240, pinnedComment), pinnedComment),
    hashtags: sanitizeTags(ttRaw.hashtags, 5, ttFallbackTags),
    disclaimer: clampText(ttRaw.disclaimer, 220, defaultDisclaimer),
  };

  const ytTags = sanitizeTags(ytRaw.hashtags, 5, ['Shorts', ...hashtags.slice(0, 4)]);
  if (!ytTags.some((t) => t.toLowerCase() === 'shorts')) ytTags.unshift('Shorts');
  const ytTitleFallback = `${req.assetSymbol ? `${req.assetSymbol}: ` : ''}${hook}`.slice(0, 80);
  const ytTitleRaw = scrubUnsafe(clampText(ytRaw.title, 90, ytTitleFallback), ytTitleFallback);
  const ytPack: GeneratedPlatformPack = {
    title: /#shorts\b/i.test(ytTitleRaw) ? ytTitleRaw : `${ytTitleRaw.slice(0, 81).trim()} #Shorts`,
    caption: scrubUnsafe(
      clampMultiline(ytRaw.caption, 4200, `${hook}\n\n${subtitle}\n\n${defaultDisclaimer}\n#Shorts`),
      `${hook}\n\n${defaultDisclaimer}\n#Shorts`
    ),
    pinnedComment: scrubUnsafe(clampText(ytRaw.pinnedComment, 260, pinnedComment), pinnedComment),
    hashtags: ytTags.slice(0, 5),
    disclaimer: clampText(ytRaw.disclaimer, 360, defaultDisclaimer),
  };

  const xFallbackTags = hashtags.slice(0, 2);
  const xTags = sanitizeTags(xRaw.hashtags, 2, xFallbackTags);
  const xFallbackCap = clampText(`${hook} — ${ctaText} ${xTags.map((t) => `#${t}`).join(' ')}`, 278);
  const xPack: GeneratedPlatformPack = {
    caption: scrubUnsafe(clampMultiline(xRaw.caption, 278, xFallbackCap), xFallbackCap),
    threadReply: scrubUnsafe(
      clampMultiline(xRaw.threadReply, 278, `${defaultCta}\n${defaultDisclaimer}`),
      `${defaultCta}\n${defaultDisclaimer}`
    ),
    pinnedComment: scrubUnsafe(
      clampText(xRaw.pinnedComment, 240, `${defaultCta} · ${defaultDisclaimer}`),
      `${defaultCta}`
    ),
    hashtags: xTags,
    disclaimer: clampText(xRaw.disclaimer, 220, defaultDisclaimer),
  };

  return {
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
    slides,
    reelBeats,
    audioNote,
    platformPacks: {
      instagram: igPack,
      tiktok: ttPack,
      youtube: ytPack,
      x: xPack,
    },
    source: 'gemini',
  };
}

export function buildSocialCopyPrompt(req: SocialCopyRequest): {
  systemInstruction: string;
  userPrompt: string;
} {
  const langLabel =
    req.language === 'en' ? 'English' : req.language === 'es' ? 'Spanish' : 'Italian';
  const goalDesc =
    req.promoGoal === 'full_site'
      ? 'Promote the ENTIRE APM Trading Lab website ecosystem — cover ALL 10 real pillars: (1) Multi-Account Dashboard Demo/Live with targets & drawdown, (2) Live TradingView Charts & Technical Scanner, (3) Trading Journal & P&L Calendar, (4) 1% Risk & R:R Calculator + 7-step Pre-Trade Checklist, (5) Strategy Builder & Backtest/Bar Replay, (6) Full Academy with Quizzes, Labs & Certificate, (7) Transparent Demo Bot Preview & Official Telegram Signal Room @apmtradinglab, (8) Social Demo Community, (9) Non-monetary Crown Credits & Premium Educational Unlocks (Bronze → Silver → Gold → King, zero cash/deposits!), and (10) Early-Access Waitlist & Ideas Box.'
      : req.promoGoal === 'telegram'
        ? 'Promote the official Telegram Signal Room @apmtradinglab (t.me/apmtradinglab), showcasing clean TradingView Live signals with Entry, Stop Loss, Take Profit, R:R ratio and risk discipline.'
        : req.promoGoal === 'fptrading'
          ? 'Invite traders to register on partner broker FP Trading to join the priority queue for the APM MT5 trading bot (temporarily locked pending release; NO minimum deposit required, do NOT mention 300€).'
          : req.promoGoal === 'website'
            ? 'Promote the free APM Trading Lab platform (TradingView Live charts, Academy modules, Risk Calculator, Technical Scanner, Pre-Trade Checklist, Trading Journal).'
            : 'Maximize Instagram saves, shares, and organic follows for @apmtradinglab with sharp educational hooks.';

  const marketLine = req.assetSymbol
    ? `Reference live asset: ${req.assetSymbol}${req.livePrice ? ` @ ${req.livePrice}` : ''}${
        typeof req.changePct === 'number'
          ? ` (${req.changePct >= 0 ? '+' : ''}${req.changePct.toFixed(2)}%)`
          : ''
      }.`
    : 'No specific price quote supplied; avoid inventing fake market prices or win-rates.';

  const fullSiteRules =
    req.promoGoal === 'full_site'
      ? [
          `STRICT FULL-SITE SCENE RULES (overrides generic rules above):`,
          `- Do NOT include asset prices or percentages inside "hook", "hookTag", or "statBadge" (this is a full-brand ecosystem showcase, not a single trade signal).`,
          `- hook: bold luxury brand headline under 48 chars (e.g. "10 Strumenti. Un Solo Desk." or "Un Solo Sito. Tutto il Trading.").`,
          `- hookTag: "APM TRADING LAB · 10 IN 1".`,
          `- statBadge: "LIVE CHARTS · ACADEMY · BOT DEMO".`,
          `- reelBeats[1].visualText: short title for modules 01–06 ONLY (NEVER write "1-5"! Example: "Analisi, Calcoli & Academy").`,
          `- reelBeats[2].visualText: short title for modules 07–10 ONLY (NEVER write "6-10"! Example: "Bot Demo, Telegram & Crediti").`,
          `- reelBeats[3].visualText: crisp closing headline under 40 chars (e.g. "Tutto in Un Solo Ecosistema").`,
          `- ctaText: STRICTLY short action button, max 36 chars (e.g. "SCOPRI APM-TRADING-LAB.AI.STUDIO"). NEVER write long sentences.`,
        ].join('\n')
      : `- ctaText: crisp action button, max 28 chars, 2 to 4 words (e.g. "ENTRA SU @APMTRADINGLAB").`;

  const systemInstruction = [
    `You are the senior social media strategist, retention editor, and anti-ban compliance specialist for APM Trading Lab.`,
    `Write ALL output fields in natural, sharp, punchy ${langLabel}. Avoid robotic phrasing and clichés.`,
    `Brand tone: institutional, obsidian & gold luxury aesthetic, direct, transparent, modern trader voice.`,
    `Watch-time & engagement rules:`,
    `- Hook MUST stop scroll in <2s, stay under 64 chars.`,
    `- hookTag: punchy uppercase 2-4 word pattern-interrupt kicker for Scene 1.`,
    `- mistakeLine: sharp relatable trader mistake for Scene 2 red card (under 90 chars).`,
    `- proLine: disciplined APM method counter-move for Scene 2 emerald card (under 90 chars).`,
    `- statBadge: tight metric strip for Scene 1.`,
    `- Final reelBeat must bridge back to saving, replaying, or commenting a debate question.`,
    `- Include a genuine question inside captions to spark comments & boost algorithm reach.`,
    fullSiteRules,
    `Anti-ban & platform compliance rules (MANDATORY):`,
    `- NEVER promise guaranteed profits, 100% win rate, zero risk, fixed returns, easy money, or doubling money.`,
    `- NEVER write "link in DM" or WhatsApp solicitation. Use clean "link in bio" or official Telegram @apmtradinglab.`,
    `- NEVER mention "Axi" (official broker is FP Trading) and NEVER mention a 300€ minimum deposit.`,
    `- Populate platformPacks for ALL 4 platforms:`,
    `  * instagram: engaging caption with line breaks, save prompt, risk disclaimer, 5-7 niche hashtags.`,
    `  * tiktok: punchy searchable caption, zero spam links, anti-ban educational wording, 3-5 hashtags.`,
    `  * youtube: SEO title under 85 chars ending with #Shorts + full description with chapters, disclaimer & 3-5 hashtags.`,
    `  * x: crisp post STRICTLY under 275 chars (1-2 hashtags max) + threadReply with full educational risk disclaimer.`,
    `- Return exactly 6 items in "slides" (for carousel 4:5) and exactly 4 items in "reelBeats" (for the ${req.durationSec ?? 12}s reel).`,
    `- Each "reelBeats" item must include a natural spoken "voiceover" sentence timed for ~${((req.durationSec ?? 12) / 4).toFixed(0)} seconds.`,
    `- Respond strictly as JSON matching the schema.`,
  ].join('\n');

  const userPrompt = [
    `Create a promotional ${req.format.toUpperCase()} content kit for APM Trading Lab.`,
    `Goal: ${goalDesc}`,
    `Topic / Angle: ${req.topic}`,
    req.promoGoal === 'full_site' ? 'Brand focus: apm-trading-lab.ai.studio & @apmtradinglab.' : marketLine,
  ].join('\n');

  return { systemInstruction, userPrompt };
}

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const prev = (userBuckets.get(uid) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_CALLS) {
    userBuckets.set(uid, prev);
    return false;
  }
  prev.push(now);
  userBuckets.set(uid, prev);
  return true;
}

export function registerSocialStudioRoutes(app: Express): void {
  const jsonParser = express.json({ limit: '128kb' });

  app.post('/api/social-studio/generate-copy', jsonParser, async (req: Request, res: Response) => {
    try {
      if (!req.headers.authorization?.match(/^Bearer\s+\S+/i)) {
        res.status(401).json({
          error: 'Accesso richiesto: effettua il login con Google per generare i testi con AI.',
        });
        return;
      }
      const user = await verifyAuthenticatedFirebaseUser(req.headers.authorization);
      if (!checkRateLimit(user.uid)) {
        res.status(429).json({
          error: 'Troppi tentativi ravvicinati. Attendi qualche minuto e riprova.',
        });
        return;
      }

      const payload = normalizeSocialCopyRequest(req.body);
      if (!payload) {
        res.status(400).json({
          error: 'Inserisci un tema valido (almeno 3 caratteri).',
        });
        return;
      }

      const apiKey = cleanGeminiApiKey(process.env.GEMINI_API_KEY);
      if (!apiKey) {
        res.status(503).json({
          error: 'Generazione AI temporaneamente non disponibile. Uso dei template locali.',
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const { systemInstruction, userPrompt } = buildSocialCopyPrompt(payload);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        generation_config: { thinking_level: 'low' },
        system_instruction: systemInstruction,
        input: [{ type: 'text', text: userPrompt }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COPY_RESPONSE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() ?? '';
      if (!rawText) {
        res.status(502).json({ error: 'Risposta AI vuota. Riprova.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const sanitized = sanitizeGeneratedSocialCopy(parsed, payload);
      res.json({ ok: true, copy: sanitized });
    } catch (err) {
      const rawStatus =
        typeof (err as { status?: number; statusCode?: number } | null)?.status === 'number'
          ? (err as { status: number }).status
          : typeof (err as { statusCode?: number } | null)?.statusCode === 'number'
            ? (err as { statusCode: number }).statusCode
            : 500;
      const rawMessage = err instanceof Error ? err.message : '';
      const lower = rawMessage.toLowerCase();
      if (
        rawStatus === 429 ||
        lower.includes('429') ||
        lower.includes('resource_exhausted') ||
        lower.includes('exceeded your current quota')
      ) {
        res.status(429).json({
          error:
            'Quota API Gemini temporaneamente esaurita (errore 429). Attendi 1 minuto e riprova, oppure aggiorna la chiave con fatturazione in Settings > Secrets.',
        });
        return;
      }
      res.status(rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500).json({
        error: rawMessage || 'Errore nella generazione dei testi social.',
      });
    }
  });
}
