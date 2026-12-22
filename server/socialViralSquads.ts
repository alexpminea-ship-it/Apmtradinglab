import { GoogleGenAI } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { verifyAuthenticatedFirebaseUser } from './botAccessVerifier.ts';
import {
  extractGroundedCitations,
  formatGeminiApiError,
  type GroundedCitation,
  type SocialPlatformId,
} from './socialMonitor.ts';

const OWNER_ADMIN_EMAIL = 'alex.p.minea@gmail.com';
const VALID_PLATFORMS = new Set<SocialPlatformId>(['instagram', 'tiktok', 'youtube', 'x']);
const VALID_LANGS = new Set<'en' | 'it' | 'es'>(['en', 'it', 'es']);
const VALID_GOALS = new Set<'viral_reach' | 'followers' | 'site_traffic' | 'saves_shares'>([
  'viral_reach',
  'followers',
  'site_traffic',
  'saves_shares',
]);

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_CALLS = 14;
const rateBuckets = new Map<string, number[]>();

const BANNED_CLAIM_REGEX =
  /(?:\b100%\s*win\b|\bsure\s*win\b|\bguaranteed\s*profits?\b|\bprofitto\s*garantito\b|\bprofitti\s*garantiti\b|\bguadagno\s*sicuro\b|\bguadagni\s*sicuri\b|\bguadagni\s*garantiti\b|\bdouble\s*your\s*money\b|\braddoppia\s*i\s*soldi\b|\bzero\s*rischio\b|\bsenza\s*rischi\b|\brisk[-\s]?free\b|\bdm\s+me\s+for\s+signals?\b|\bscrivimi\s+in\s+dm\b|€\s*300\b|\b300\s*€|€\s*500\b|\b500\s*€|\bbonus\s*100%|100%\s*(?:deposit\s*)?bonus\b|\bsaint\s*lucia\b|\b2023-00231\b)/gi;

export interface SquadAgentBrief {
  id: string;
  nameIt: string;
  roleIt: string;
  taskIt: string;
  opinion: 'SPINGI' | 'OK' | 'ATTENZIONE' | 'VETO';
  noteIt: string;
}

export interface SquadContentPiece {
  id: string;
  formatLabel: string;
  title: string;
  hook: string;
  scriptOrBody: string;
  slidesOrBeats: string[];
  caption: string;
  pinnedComment: string;
  hashtags: string[];
  cta: string;
  utmUrl: string;
  bestTimeIt: string;
  viralScore: number;
  whyItCanGoViralIt: string;
  complianceOk: boolean;
  complianceNoteIt: string;
}

export interface PlatformViralSquadResult {
  platform: SocialPlatformId;
  label: string;
  handle: string;
  profileUrl: string;
  priorityRank: number;
  pushScore: number;
  pushBadgeIt: string;
  strategySummaryIt: string;
  whereToPushIt: string;
  weeklyCadenceIt: string;
  avoidIt: string;
  bots: SquadAgentBrief[];
  contentPack: SquadContentPiece[];
}

export interface ViralSquadsReport {
  generatedAtIso: string;
  topic: string;
  goal: 'viral_reach' | 'followers' | 'site_traffic' | 'saves_shares';
  language: 'en' | 'it' | 'es';
  usedLiveWebSearch: boolean;
  topPlatform: SocialPlatformId;
  executivePlanIt: string;
  whereToPushHardestIt: string;
  crossPostFlowIt: string;
  squads: PlatformViralSquadResult[];
  citations: GroundedCitation[];
}

export interface SquadRequestInput {
  targetPlatform: SocialPlatformId | 'all';
  language: 'en' | 'it' | 'es';
  goal: 'viral_reach' | 'followers' | 'site_traffic' | 'saves_shares';
  topic: string;
  useLiveWebSearch: boolean;
  platformHints: Partial<Record<SocialPlatformId, string>>;
}

export const PLATFORM_META: Record<
  SocialPlatformId,
  {
    label: string;
    handle: string;
    profileUrl: string;
    defaultBots: Array<{ id: string; nameIt: string; roleIt: string; taskIt: string }>;
  }
> = {
  instagram: {
    label: 'Instagram',
    handle: '@apmtradinglab',
    profileUrl: 'https://www.instagram.com/apmtradinglab/',
    defaultBots: [
      { id: 'ig_trend', nameIt: 'Bot Trend IG', roleIt: 'Idee Virali', taskIt: 'Trova formati Reel e caroselli da salvare.' },
      { id: 'ig_hook', nameIt: 'Bot Hook IG', roleIt: 'Primi 2 Secondi', taskIt: 'Ferma lo scroll con ganci brevi e chiari.' },
      { id: 'ig_prod', nameIt: 'Bot Reel & Caroselli', roleIt: 'Script & Slide', taskIt: 'Prepara testi a schermo, caption e hashtag.' },
      { id: 'ig_guard', nameIt: 'Bot Regole IG [VETO]', roleIt: 'Sicurezza & Orari', taskIt: 'Evita ban, promesse false e sceglie quando pubblicare.' },
    ],
  },
  tiktok: {
    label: 'TikTok',
    handle: '@apmtradinglab',
    profileUrl: 'https://www.tiktok.com/@apmtradinglab',
    defaultBots: [
      { id: 'tt_trend', nameIt: 'Bot Trend TikTok', roleIt: 'Temi Caldi', taskIt: 'Individua errori e miti trading che fanno commentare.' },
      { id: 'tt_hook', nameIt: 'Bot Hook 1° Sec', roleIt: 'Anti-Skip', taskIt: 'Frase iniziale diretta per tenere la gente fino alla fine.' },
      { id: 'tt_prod', nameIt: 'Bot Video Veloci', roleIt: 'Script Tagliati', taskIt: 'Prepara clip 12–20s con cambi testo ogni 2–3 secondi.' },
      { id: 'tt_guard', nameIt: 'Bot Regole TT [VETO]', roleIt: 'Anti-Shadowban', taskIt: 'Blocca frasi rischiose e spinge i commenti educativi.' },
    ],
  },
  youtube: {
    label: 'YouTube',
    handle: '@apmtradinglab',
    profileUrl: 'https://www.youtube.com/@apmtradinglab',
    defaultBots: [
      { id: 'yt_trend', nameIt: 'Bot Ricerca YT', roleIt: 'Parole Cercate', taskIt: 'Sceglie argomenti ricercati su Google e YouTube.' },
      { id: 'yt_hook', nameIt: 'Bot Titolo & Cover', roleIt: 'Alto Clic (CTR)', taskIt: 'Crea titoli chiari e testo corto per copertina.' },
      { id: 'yt_prod', nameIt: 'Bot Shorts & Video', roleIt: 'Scaletta', taskIt: 'Prepara Shorts 30s e struttura per video da 5 min.' },
      { id: 'yt_guard', nameIt: 'Bot SEO & Regole YT', roleIt: 'Descrizione Pulita', taskIt: 'Ottimizza descrizione, disclaimer e zero clickbait falso.' },
    ],
  },
  x: {
    label: 'X (Twitter)',
    handle: '@apmtradinglab',
    profileUrl: 'https://x.com/apmtradinglab',
    defaultBots: [
      { id: 'x_trend', nameIt: 'Bot Trend X', roleIt: 'Discussioni Live', taskIt: 'Cerca argomenti caldi Oro, FX e Macro su cui entrare.' },
      { id: 'x_hook', nameIt: 'Bot Hook & Thread', roleIt: 'Bookmark', taskIt: 'Scrive prima riga forte e thread corti salvabili.' },
      { id: 'x_prod', nameIt: 'Bot Repliche X', roleIt: 'Dialogo Utile', taskIt: 'Prepara post e repliche umane senza spam.' },
      { id: 'x_guard', nameIt: 'Bot Regole X [VETO]', roleIt: 'Sicurezza 280 Char', taskIt: 'Controlla limite 280, zero DM spam e regole broker.' },
    ],
  },
};

const PLATFORM_ORDER: SocialPlatformId[] = ['instagram', 'tiktok', 'youtube', 'x'];

function cleanApiKey(raw: string | undefined): string {
  return (raw || '').trim().replace(/^["']|["']$/g, '');
}

function clampText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export function sanitizeViralText(text: string): { clean: string; flagged: boolean } {
  const original = (text || '').trim();
  const hasBanned = BANNED_CLAIM_REGEX.test(original);
  BANNED_CLAIM_REGEX.lastIndex = 0;
  const clean = original
    .replace(BANNED_CLAIM_REGEX, '')
    .replace(/https?:\/\/(?:www\.)?apmtradinglab\.com/gi, 'https://apm-trading-lab.ai.studio')
    .replace(/(?<!@)\b(?:www\.)?apmtradinglab\.com\b/gi, 'apm-trading-lab.ai.studio')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { clean, flagged: hasBanned };
}

export function buildPlatformUtmUrl(platform: SocialPlatformId, contentSlug: string): string {
  const safeSlug = (contentSlug || 'viral_pack')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .slice(0, 32);
  const params = new URLSearchParams({
    utm_source: platform,
    utm_medium: 'social_organic',
    utm_campaign: 'viral_squad',
    utm_content: safeSlug || 'viral_pack',
  });
  return `https://apm-trading-lab.ai.studio/?${params.toString()}`;
}

export function normalizeSquadRequest(rawBody: unknown): SquadRequestInput {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const rawPlat = clampText(body.targetPlatform, 16).toLowerCase();
  const targetPlatform: SocialPlatformId | 'all' = VALID_PLATFORMS.has(rawPlat as SocialPlatformId)
    ? (rawPlat as SocialPlatformId)
    : 'all';
  const rawLang = clampText(body.language, 4).toLowerCase() as 'en' | 'it' | 'es';
  const rawGoal = clampText(body.goal, 20).toLowerCase() as SquadRequestInput['goal'];
  const rawHints = (body.platformHints && typeof body.platformHints === 'object'
    ? body.platformHints
    : {}) as Record<string, unknown>;

  const platformHints: Partial<Record<SocialPlatformId, string>> = {};
  for (const p of PLATFORM_ORDER) {
    const h = clampText(rawHints[p], 220);
    if (h) platformHints[p] = h;
  }

  return {
    targetPlatform,
    language: VALID_LANGS.has(rawLang) ? rawLang : 'en',
    goal: VALID_GOALS.has(rawGoal) ? rawGoal : 'viral_reach',
    topic: clampText(body.topic, 160) || 'XAUUSD Gold, risk management & beginner mistakes',
    useLiveWebSearch: body.useLiveWebSearch === true,
    platformHints,
  };
}

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(uid) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_CALLS) {
    rateBuckets.set(uid, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(uid, prev);
  return true;
}

const SQUAD_BOT_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    opinion: { type: 'string' },
    noteIt: { type: 'string' },
  },
  required: ['id', 'opinion', 'noteIt'],
} as const;

const CONTENT_PIECE_SCHEMA = {
  type: 'object',
  properties: {
    formatLabel: { type: 'string' },
    title: { type: 'string' },
    hook: { type: 'string' },
    scriptOrBody: { type: 'string' },
    slidesOrBeats: { type: 'array', items: { type: 'string' } },
    caption: { type: 'string' },
    pinnedComment: { type: 'string' },
    hashtags: { type: 'array', items: { type: 'string' } },
    cta: { type: 'string' },
    bestTimeIt: { type: 'string' },
    viralScore: { type: 'number' },
    whyItCanGoViralIt: { type: 'string' },
  },
  required: [
    'formatLabel',
    'title',
    'hook',
    'scriptOrBody',
    'slidesOrBeats',
    'caption',
    'pinnedComment',
    'hashtags',
    'cta',
    'bestTimeIt',
    'viralScore',
    'whyItCanGoViralIt',
  ],
} as const;

const VIRAL_SQUADS_SCHEMA = {
  type: 'object',
  properties: {
    executivePlanIt: { type: 'string' },
    whereToPushHardestIt: { type: 'string' },
    crossPostFlowIt: { type: 'string' },
    squads: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          platform: { type: 'string' },
          pushScore: { type: 'number' },
          pushBadgeIt: { type: 'string' },
          strategySummaryIt: { type: 'string' },
          whereToPushIt: { type: 'string' },
          weeklyCadenceIt: { type: 'string' },
          avoidIt: { type: 'string' },
          bots: { type: 'array', items: SQUAD_BOT_SCHEMA },
          contentPack: { type: 'array', items: CONTENT_PIECE_SCHEMA },
        },
        required: [
          'platform',
          'pushScore',
          'pushBadgeIt',
          'strategySummaryIt',
          'whereToPushIt',
          'weeklyCadenceIt',
          'avoidIt',
          'bots',
          'contentPack',
        ],
      },
    },
  },
  required: ['executivePlanIt', 'whereToPushHardestIt', 'crossPostFlowIt', 'squads'],
} as const;

export function sanitizeViralSquadsReport(
  raw: Record<string, unknown>,
  req: SquadRequestInput,
  citations: GroundedCitation[],
  nowIso = new Date().toISOString()
): ViralSquadsReport {
  const requestedPlatforms: SocialPlatformId[] =
    req.targetPlatform === 'all' ? PLATFORM_ORDER : [req.targetPlatform];

  const rawSquads = Array.isArray(raw.squads) ? raw.squads : [];
  const byPlat = new Map<SocialPlatformId, Record<string, unknown>>();
  for (const item of rawSquads) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const p = clampText(rec.platform, 16).toLowerCase() as SocialPlatformId;
    if (VALID_PLATFORMS.has(p)) {
      byPlat.set(p, rec);
    }
  }

  const parsedSquads: PlatformViralSquadResult[] = requestedPlatforms.map((platform) => {
    const meta = PLATFORM_META[platform];
    const rec = byPlat.get(platform) || {};
    const rawScore = Number(rec.pushScore);
    const pushScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 72;

    const rawBots = Array.isArray(rec.bots) ? rec.bots : [];
    const botsById = new Map<string, Record<string, unknown>>();
    for (const b of rawBots) {
      if (!b || typeof b !== 'object') continue;
      const br = b as Record<string, unknown>;
      const id = clampText(br.id, 24);
      if (id) botsById.set(id, br);
    }

    const bots: SquadAgentBrief[] = meta.defaultBots.map((def) => {
      const hit = botsById.get(def.id);
      const rawOp = clampText(hit?.opinion, 16).toUpperCase();
      const opinion: SquadAgentBrief['opinion'] =
        rawOp === 'SPINGI' || rawOp === 'OK' || rawOp === 'ATTENZIONE' || rawOp === 'VETO'
          ? rawOp
          : 'OK';
      const note = sanitizeViralText(clampText(hit?.noteIt, 240)).clean || def.taskIt;
      return {
        ...def,
        opinion,
        noteIt: note,
      };
    });

    const rawPack = Array.isArray(rec.contentPack) ? rec.contentPack : [];
    const contentPack: SquadContentPiece[] = rawPack.slice(0, 3).map((c, idx) => {
      const cr = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
      const titleCheck = sanitizeViralText(clampText(cr.title, 120));
      const hookCheck = sanitizeViralText(clampText(cr.hook, 220));
      const scriptCheck = sanitizeViralText(clampText(cr.scriptOrBody, 1200));
      const captionCheck = sanitizeViralText(clampText(cr.caption, 900));
      const pinnedCheck = sanitizeViralText(clampText(cr.pinnedComment, 360));
      const ctaCheck = sanitizeViralText(clampText(cr.cta, 220));
      const anyFlagged =
        titleCheck.flagged ||
        hookCheck.flagged ||
        scriptCheck.flagged ||
        captionCheck.flagged ||
        pinnedCheck.flagged ||
        ctaCheck.flagged;

      const slidesRaw = Array.isArray(cr.slidesOrBeats) ? cr.slidesOrBeats : [];
      const slidesOrBeats = slidesRaw
        .slice(0, 7)
        .map((s) => sanitizeViralText(clampText(s, 220)).clean)
        .filter(Boolean);

      const hashtagsRaw = Array.isArray(cr.hashtags) ? cr.hashtags : [];
      const hashtags = hashtagsRaw
        .slice(0, platform === 'x' ? 2 : 8)
        .map((h) => {
          const clean = clampText(h, 36).replace(/[^A-Za-z0-9_#]/g, '');
          if (!clean) return '';
          return clean.startsWith('#') ? clean : `#${clean}`;
        })
        .filter(Boolean);

      const rawViral = Number(cr.viralScore);
      const viralScore = Number.isFinite(rawViral)
        ? Math.max(0, Math.min(100, Math.round(rawViral)))
        : 75;

      const utmUrl = buildPlatformUtmUrl(platform, `${platform}_${idx + 1}`);

      return {
        id: `${platform}_piece_${idx + 1}`,
        formatLabel:
          clampText(cr.formatLabel, 48) ||
          (platform === 'instagram'
            ? idx === 0
              ? 'Reel 9:16'
              : 'Carosello 4:5'
            : platform === 'tiktok'
              ? 'Video 9:16'
              : platform === 'youtube'
                ? idx === 0
                  ? 'YouTube Shorts'
                  : 'Video Lungo'
                : idx === 0
                  ? 'Post Singolo X'
                  : 'Mini-Thread X'),
        title: titleCheck.clean || `Idea ${idx + 1} per ${meta.label}`,
        hook: hookCheck.clean || 'Hook educativo pronto per fermare lo scroll.',
        scriptOrBody: scriptCheck.clean,
        slidesOrBeats,
        caption: captionCheck.clean,
        pinnedComment: pinnedCheck.clean,
        hashtags,
        cta: ctaCheck.clean || 'Try the free APM Trading Lab tools (link in bio).',
        utmUrl,
        bestTimeIt: clampText(cr.bestTimeIt, 80) || '12:30 – 14:00 o 18:30 – 20:30 CET',
        viralScore,
        whyItCanGoViralIt:
          sanitizeViralText(clampText(cr.whyItCanGoViralIt, 260)).clean ||
          'Sfrutta una domanda reale e un consiglio salvabile.',
        complianceOk: !anyFlagged,
        complianceNoteIt: anyFlagged
          ? 'Alcune frasi rischiose sono state ripulite automaticamente dal Bot Regole.'
          : 'Approvato: educativo, zero promesse guadagno, zero spam.',
      };
    });

    return {
      platform,
      label: meta.label,
      handle: meta.handle,
      profileUrl: meta.profileUrl,
      priorityRank: 1,
      pushScore,
      pushBadgeIt:
        sanitizeViralText(clampText(rec.pushBadgeIt, 48)).clean ||
        (pushScore >= 80 ? 'SPINGI AL MASSIMO' : 'COSTANZA & TEST'),
      strategySummaryIt:
        sanitizeViralText(clampText(rec.strategySummaryIt, 360)).clean ||
        `Squadra ${meta.label} pronta con contenuti educativi ad alta salvabilità.`,
      whereToPushIt:
        sanitizeViralText(clampText(rec.whereToPushIt, 280)).clean ||
        'Concentrati su contenuti brevi ad alta retention e salva/condividi.',
      weeklyCadenceIt: clampText(rec.weeklyCadenceIt, 100) || '4–5 post/settimana',
      avoidIt:
        sanitizeViralText(clampText(rec.avoidIt, 240)).clean ||
        'Evita promesse facili, link aggressivi e post troppo lunghi senza hook.',
      bots,
      contentPack,
    };
  });

  // Sort by pushScore descending and assign exact priorityRank 1..N
  const sorted = [...parsedSquads].sort((a, b) => b.pushScore - a.pushScore);
  sorted.forEach((sq, idx) => {
    sq.priorityRank = idx + 1;
  });

  return {
    generatedAtIso: nowIso,
    topic: req.topic,
    goal: req.goal,
    language: req.language,
    usedLiveWebSearch: req.useLiveWebSearch,
    topPlatform: sorted[0]?.platform ?? 'instagram',
    executivePlanIt:
      sanitizeViralText(clampText(raw.executivePlanIt, 460)).clean ||
      'Piano settimanale pronto: crea un contenuto base e adattalo su ogni social con le rispettive squadre.',
    whereToPushHardestIt:
      sanitizeViralText(clampText(raw.whereToPushHardestIt, 360)).clean ||
      `Spingi prima su ${sorted[0]?.label ?? 'Instagram'} e riusa subito la stessa idea sugli altri canali.`,
    crossPostFlowIt:
      sanitizeViralText(clampText(raw.crossPostFlowIt, 380)).clean ||
      '1 idea forte -> Reel IG -> Video TikTok -> YouTube Shorts -> Post + Thread su X.',
    squads: sorted,
    citations,
  };
}

async function requireOwner(req: Request): Promise<{ uid: string; email: string }> {
  if (!req.headers.authorization?.match(/^Bearer\s+\S+/i)) {
    const err = new Error('Accedi con il tuo account Google Owner per attivare le squadre bot.');
    (err as { statusCode?: number }).statusCode = 401;
    throw err;
  }
  const user = await verifyAuthenticatedFirebaseUser(req.headers.authorization);
  if (user.email !== OWNER_ADMIN_EMAIL) {
    const err = new Error('Area riservata al proprietario APM Trading Lab.');
    (err as { statusCode?: number }).statusCode = 403;
    throw err;
  }
  return user;
}

export function registerSocialViralSquadRoutes(app: Express): void {
  const jsonParser = express.json({ limit: '128kb' });

  app.post('/api/social-monitor/squad-pack', jsonParser, async (req: Request, res: Response) => {
    try {
      const user = await requireOwner(req);
      if (!checkRateLimit(user.uid)) {
        res.status(429).json({
          error: 'Troppe richieste ravvicinate alle squadre bot. Attendi qualche minuto.',
        });
        return;
      }

      const apiKey = cleanApiKey(process.env.GEMINI_API_KEY);
      if (!apiKey) {
        res.status(503).json({
          error: 'GEMINI_API_KEY non configurata sul server. Verifica la chiave in Settings > Secrets.',
        });
        return;
      }

      const normalized = normalizeSquadRequest(req.body);
      const langLabel =
        normalized.language === 'it'
          ? 'Italian'
          : normalized.language === 'es'
            ? 'Spanish'
            : 'English';

      const goalDesc: Record<SquadRequestInput['goal'], string> = {
        viral_reach: 'Maximum organic viral reach, watch time, and discovery from non-followers',
        followers: 'Convert viewers into loyal followers with repeatable educational series',
        site_traffic: 'Send qualified clicks to the free pre-launch APM Trading Lab website (https://apm-trading-lab.ai.studio/)',
        saves_shares: 'Maximize bookmarks, saves, and shares with crisp checklists and frameworks',
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      let trendBrief = '';
      let citations: GroundedCitation[] = [];
      let liveSearchSucceeded = false;

      if (normalized.useLiveWebSearch) {
        try {
          const searchInteraction = await ai.interactions.create({
            model: 'gemini-helium',
            store: false,
            generation_config: { thinking_level: 'low' },
            tools: [{ type: 'google_search' }],
            input: [
              {
                type: 'text',
                text: `Search current trending educational trading discussion angles on Instagram Reels, TikTok, YouTube Shorts, and X about: "${normalized.topic}". Keep it factual, focused on formats, hooks, and audience questions (no hype or fake numbers). Summarize in 8 short lines.`,
              },
            ],
          });
          trendBrief = searchInteraction.output_text?.trim() || '';
          citations = extractGroundedCitations(searchInteraction.steps);
          liveSearchSucceeded = Boolean(trendBrief);
        } catch {
          // Gracefully fall back to single-call Flash Lite generation when Google Search quota is exhausted (429)
          trendBrief = '';
          citations = [];
          liveSearchSucceeded = false;
        }
      }

      const targetPlatforms: SocialPlatformId[] =
        normalized.targetPlatform === 'all' ? PLATFORM_ORDER : [normalized.targetPlatform];

      const platformInstructions = targetPlatforms
        .map((p) => {
          const meta = PLATFORM_META[p];
          const botIds = meta.defaultBots.map((b) => `${b.id} (${b.nameIt})`).join(', ');
          const hint = normalized.platformHints[p]
            ? ` | Owner real note: "${normalized.platformHints[p]}"`
            : '';
          return `- platform="${p}" (${meta.label} ${meta.handle}) | required bot ids: ${botIds}${hint}`;
        })
        .join('\n');

      const systemInstruction = [
        'You are the APM Trading Lab Multi-Social Viral Bot Command Center (4 dedicated squads: Instagram, TikTok, YouTube, X).',
        'Write ALL strategy explanations, bot notes (noteIt), executivePlanIt, whereToPushHardestIt, crossPostFlowIt, bestTimeIt, whyItCanGoViralIt, weeklyCadenceIt, avoidIt, pushBadgeIt in very SIMPLE, kid-proof ITALIAN.',
        `Write ALL ready-to-publish content fields (title, hook, scriptOrBody, slidesOrBeats, caption, pinnedComment, cta) strictly in ${langLabel}.`,
        'MANDATORY RULES (never break):',
        '- NEVER invent fake follower counts, fake view counts, or guaranteed viral promises.',
        '- NEVER promise profits, win rates, zero risk, financial advice, free signals, deposit amounts (€300/€500), 100% bonuses, or "DM me for signals".',
        '- If PU Prime is ever mentioned, ONLY cite PU Prime LLC (St. Vincent, 271 LLC 2020), non-EU/CONSOB, high CFD risk. Better: focus purely on education, psychology, risk math, and free Academy/tools.',
        '- Use ONLY https://apm-trading-lab.ai.studio/ if citing the website (never apmtradinglab.com).',
        '- Be honest about WHERE to push hardest right now using real format dynamics (short-form Reels/TikTok/Shorts for discovery, X for live conversations & bookmarks, YouTube long/Shorts for search longevity) plus any Owner real notes provided.',
        '- For each requested platform, return EXACTLY 2 distinct ready-to-publish content pieces in contentPack (e.g., IG: 1 Reel 9:16 + 1 Carousel 4:5; TikTok: 2 fast 9:16 scripts; YouTube: 1 Shorts + 1 Long Video outline; X: 1 Punchy Post <=240 chars + 1 Mini-Thread).',
        '- Keep X caption/post text <= 240 chars and max 2 hashtags.',
        '- Return ALL 4 bot ids requested per platform with opinion strictly one of: "SPINGI", "OK", "ATTENZIONE", "VETO".',
      ].join('\n');

      const userPrompt = [
        `Topic / Angle: "${normalized.topic}"`,
        `Primary Goal: ${goalDesc[normalized.goal]}`,
        `Target Content Language: ${langLabel}`,
        '',
        'Platforms & required squad bot IDs:',
        platformInstructions,
        trendBrief ? `\nLive Web Trend Context:\n${trendBrief.slice(0, 3000)}` : '',
        '',
        'Generate the prioritized multi-social push plan, each platform squad analysis, and 2 ready-to-post viral educational pieces per requested platform.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction: systemInstruction,
        input: [{ type: 'text', text: userPrompt }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: VIRAL_SQUADS_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '';
      if (!rawText) {
        res.status(502).json({
          error: 'Le squadre bot non hanno restituito il piano virale. Riprova tra poco.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const report = sanitizeViralSquadsReport(
        parsed,
        { ...normalized, useLiveWebSearch: liveSearchSucceeded },
        citations
      );
      res.json({ success: true, report });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });
}
