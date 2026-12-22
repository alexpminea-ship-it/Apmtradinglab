import { GoogleGenAI } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { verifyAuthenticatedFirebaseUser } from './botAccessVerifier.ts';
import {
  extractGroundedCitations,
  formatGeminiApiError,
  type GroundedCitation,
} from './socialMonitor.ts';
import {
  buildXSearchUrls,
  classifyXUrl,
  evaluateXReplyCompliance,
  mergeBotVerdict,
  sanitizeXUrl,
  type XBotReviewEntry,
  type XOpportunityKind,
  type XReplyComplianceResult,
  type XReplyLanguage,
  type XReplyTone,
  type XReplyVerdict,
  type XReviewBotRole,
  type XSearchMode,
} from '../src/utils/xReplyCompliance.ts';

const OWNER_ADMIN_EMAIL = 'alex.p.minea@gmail.com';
const VALID_LANGS = new Set<XReplyLanguage>(['en', 'it', 'es']);
const VALID_TONES = new Set<XReplyTone>(['educativo', 'domanda', 'dato_tecnico']);
const VALID_MODES = new Set<XSearchMode>(['posts', 'pages', 'both']);
const VALID_BOT_ROLES = new Set<XReviewBotRole>([
  'TREND_CALENDAR',
  'COMMUNITY',
  'COMPLIANCE',
  'SOCIAL_COORDINATOR',
]);
const VALID_OPINIONS = new Set<XBotReviewEntry['opinion']>(['FAVORABLE', 'CAUTION', 'VETO']);

const BOT_LABELS_IT: Record<XReviewBotRole, string> = {
  TREND_CALENDAR: 'Bot Trend & Temi',
  COMMUNITY: 'Bot Community',
  COMPLIANCE: 'Bot Compliance [VETO]',
  SOCIAL_COORDINATOR: 'Coordinatore Social',
};

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_CALLS = 18;
const rateBuckets = new Map<string, number[]>();

export interface XSearchRequest {
  query: string;
  mode: XSearchMode;
  language: XReplyLanguage;
  tone: XReplyTone;
  useLiveWebSearch: boolean;
}

export interface XAnalyzeReplyRequest {
  postUrl: string | null;
  authorHandle: string;
  postText: string;
  draftReply: string;
  language: XReplyLanguage;
  tone: XReplyTone;
}

export interface XReplyOpportunity {
  id: string;
  kind: XOpportunityKind;
  handle: string;
  title: string;
  url: string;
  summaryIt: string;
  relevanceScore: number;
  suggestedReply: string;
  saferRewrite: string;
  verdict: XReplyVerdict;
  botReviews: XBotReviewEntry[];
  compliance: XReplyComplianceResult;
}

export interface XSmartQueryItem {
  id: string;
  labelIt: string;
  query: string;
  whyItWorksIt: string;
  livePostsUrl: string;
  topPostsUrl: string;
  pagesUrl: string;
}

export interface XReadyReplyTemplate {
  id: string;
  toneLabelIt: string;
  useWhenIt: string;
  reply: string;
  saferRewrite: string;
  verdict: XReplyVerdict;
  botReviews: XBotReviewEntry[];
  compliance: XReplyComplianceResult;
}

export type XSearchModeUsed = 'smart_kit' | 'live_google_search' | 'fallback_from_429';

export interface XSearchResponse {
  searchedAtIso: string;
  query: string;
  language: XReplyLanguage;
  mode: XSearchMode;
  tone: XReplyTone;
  modeUsed: XSearchModeUsed;
  directSearchUrls: {
    livePostsUrl: string;
    topPostsUrl: string;
    pagesUrl: string;
    effectiveQuery: string;
  };
  searchNoteIt: string;
  opportunities: XReplyOpportunity[];
  smartQueries: XSmartQueryItem[];
  readyTemplates: XReadyReplyTemplate[];
  allCitations: GroundedCitation[];
}

export interface XAnalyzeReplyResponse {
  analyzedAtIso: string;
  postUrl: string | null;
  authorHandle: string;
  draftReply: string;
  saferRewrite: string;
  verdict: XReplyVerdict;
  summaryIt: string;
  botReviews: XBotReviewEntry[];
  compliance: XReplyComplianceResult;
}

function cleanApiKey(raw: string | undefined): string {
  return (raw || '').trim().replace(/^["']|["']$/g, '');
}

function clampText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isQuota429Error(err: unknown): boolean {
  const status =
    typeof (err as { status?: number; statusCode?: number } | null)?.status === 'number'
      ? (err as { status: number }).status
      : typeof (err as { statusCode?: number } | null)?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 0;
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('exceeded your current quota') ||
    msg.includes('rate limit')
  );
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

export function normalizeXSearchRequest(rawBody: unknown): XSearchRequest {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const query =
    clampText(body.query, 140).replace(/\s+/g, ' ') || 'XAUUSD gold trading risk management';
  const rawMode = clampText(body.mode, 16).toLowerCase() as XSearchMode;
  const rawLang = clampText(body.language, 4).toLowerCase() as XReplyLanguage;
  const rawTone = clampText(body.tone, 20).toLowerCase() as XReplyTone;

  return {
    query,
    mode: VALID_MODES.has(rawMode) ? rawMode : 'both',
    language: VALID_LANGS.has(rawLang) ? rawLang : 'en',
    tone: VALID_TONES.has(rawTone) ? rawTone : 'educativo',
    useLiveWebSearch: body.useLiveWebSearch === true,
  };
}

export function normalizeXAnalyzeRequest(rawBody: unknown): XAnalyzeReplyRequest {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const rawUrl = clampText(body.postUrl, 300);
  const safeUrl = rawUrl ? sanitizeXUrl(rawUrl) : null;
  const classified = safeUrl ? classifyXUrl(safeUrl) : null;
  const rawHandle = clampText(body.authorHandle, 40).replace(/[^A-Za-z0-9_@]/g, '');
  const handle = rawHandle
    ? rawHandle.startsWith('@')
      ? rawHandle
      : `@${rawHandle}`
    : classified?.handle || '@utente_x';
  const rawLang = clampText(body.language, 4).toLowerCase() as XReplyLanguage;
  const rawTone = clampText(body.tone, 20).toLowerCase() as XReplyTone;

  return {
    postUrl: safeUrl,
    authorHandle: handle,
    postText: clampText(body.postText, 1200),
    draftReply: clampText(body.draftReply, 600),
    language: VALID_LANGS.has(rawLang) ? rawLang : 'en',
    tone: VALID_TONES.has(rawTone) ? rawTone : 'educativo',
  };
}

export function filterVerifiedXCitations(
  citations: GroundedCitation[],
  mode: XSearchMode
): Array<{
  url: string;
  title: string;
  kind: XOpportunityKind;
  handle: string;
}> {
  const seen = new Set<string>();
  const out: Array<{
    url: string;
    title: string;
    kind: XOpportunityKind;
    handle: string;
  }> = [];

  for (const cit of citations) {
    const classified = classifyXUrl(cit.url);
    if (!classified) continue;
    if (classified.kind === 'search') continue;
    if (classified.handle.toLowerCase() === '@apmtradinglab') continue;
    if (mode === 'posts' && classified.kind !== 'post') continue;
    if (mode === 'pages' && classified.kind !== 'page') continue;
    if (seen.has(classified.normalizedUrl)) continue;
    seen.add(classified.normalizedUrl);
    out.push({
      url: classified.normalizedUrl,
      title: clampText(cit.title, 120) || classified.handle,
      kind: classified.kind,
      handle: classified.handle,
    });
    if (out.length >= 8) break;
  }

  if (out.length === 0 && mode !== 'both') {
    return filterVerifiedXCitations(citations, 'both');
  }
  return out;
}

export function extractXUrlsFromText(text: string): GroundedCitation[] {
  const matches =
    (text || '').match(/https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/[^\s)"'<>]+/gi) ?? [];
  const seen = new Set<string>();
  const out: GroundedCitation[] = [];
  for (const raw of matches) {
    const clean = raw.replace(/[.,;!?]+$/, '');
    const normalized = sanitizeXUrl(clean);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push({ url: normalized });
    if (out.length >= 10) break;
  }
  return out;
}

function normalizeBotReviews(
  rawReviews: unknown,
  compliance: XReplyComplianceResult,
  finalVerdict: XReplyVerdict
): XBotReviewEntry[] {
  const byRole = new Map<XReviewBotRole, XBotReviewEntry>();
  if (Array.isArray(rawReviews)) {
    for (const item of rawReviews) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const role = clampText(rec.botRole, 24).toUpperCase() as XReviewBotRole;
      if (!VALID_BOT_ROLES.has(role)) continue;
      const rawOp = clampText(rec.opinion, 16).toUpperCase() as XBotReviewEntry['opinion'];
      const opinion: XBotReviewEntry['opinion'] = VALID_OPINIONS.has(rawOp) ? rawOp : 'CAUTION';
      const noteIt = clampText(rec.noteIt, 240) || 'Controllo completato.';
      byRole.set(role, {
        botRole: role,
        botName: BOT_LABELS_IT[role],
        opinion,
        noteIt,
      });
    }
  }

  const complianceOpinion: XBotReviewEntry['opinion'] = !compliance.ok
    ? 'VETO'
    : compliance.verdict === 'CAUTELA'
      ? 'CAUTION'
      : 'FAVORABLE';
  const complianceNote = !compliance.ok
    ? `VETO attivo: ${compliance.violations[0]}`
    : compliance.warnings.length > 0
      ? `Attenzione: ${compliance.warnings[0]}`
      : 'OK: nessuna promessa vietata, nessun spam DM, lunghezza sicura.';

  const existingCompliance = byRole.get('COMPLIANCE');
  const mergedComplianceOpinion: XBotReviewEntry['opinion'] =
    complianceOpinion === 'VETO' || existingCompliance?.opinion === 'VETO'
      ? 'VETO'
      : complianceOpinion === 'CAUTION' || existingCompliance?.opinion === 'CAUTION'
        ? 'CAUTION'
        : 'FAVORABLE';

  byRole.set('COMPLIANCE', {
    botRole: 'COMPLIANCE',
    botName: BOT_LABELS_IT.COMPLIANCE,
    opinion: mergedComplianceOpinion,
    noteIt: !compliance.ok ? complianceNote : existingCompliance?.noteIt || complianceNote,
  });

  const coordOpinion: XBotReviewEntry['opinion'] =
    finalVerdict === 'BLOCCATO'
      ? 'VETO'
      : finalVerdict === 'CAUTELA'
        ? 'CAUTION'
        : 'FAVORABLE';
  const coordNote =
    finalVerdict === 'BLOCCATO'
      ? 'Bloccata prima della pubblicazione: usa la versione sicura o modifica il testo.'
      : finalVerdict === 'CAUTELA'
        ? 'Pubblicabile solo dopo un rapido controllo manuale del tono.'
        : 'Pronta da copiare e incollare manualmente su X.';

  byRole.set('SOCIAL_COORDINATOR', {
    botRole: 'SOCIAL_COORDINATOR',
    botName: BOT_LABELS_IT.SOCIAL_COORDINATOR,
    opinion: coordOpinion,
    noteIt:
      byRole.get('SOCIAL_COORDINATOR')?.opinion === coordOpinion
        ? byRole.get('SOCIAL_COORDINATOR')!.noteIt
        : coordNote,
  });

  const orderedRoles: XReviewBotRole[] = [
    'TREND_CALENDAR',
    'COMMUNITY',
    'COMPLIANCE',
    'SOCIAL_COORDINATOR',
  ];
  return orderedRoles.map(
    (role) =>
      byRole.get(role) ?? {
        botRole: role,
        botName: BOT_LABELS_IT[role],
        opinion: role === 'COMPLIANCE' || role === 'SOCIAL_COORDINATOR' ? coordOpinion : 'FAVORABLE',
        noteIt:
          role === 'TREND_CALENDAR'
            ? 'Tema coerente con educazione trading, rischio e mercati.'
            : 'Tono umano e utile per avviare conversazione.',
      }
  );
}

const BOT_REVIEW_ITEM_SCHEMA = {
  type: 'object',
  properties: {
    botRole: { type: 'string' },
    opinion: { type: 'string' },
    noteIt: { type: 'string' },
  },
  required: ['botRole', 'opinion', 'noteIt'],
} as const;

const X_SMART_KIT_SCHEMA = {
  type: 'object',
  properties: {
    searchNoteIt: { type: 'string' },
    smartQueries: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          labelIt: { type: 'string' },
          query: { type: 'string' },
          whyItWorksIt: { type: 'string' },
        },
        required: ['labelIt', 'query', 'whyItWorksIt'],
      },
    },
    readyTemplates: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          toneLabelIt: { type: 'string' },
          useWhenIt: { type: 'string' },
          reply: { type: 'string' },
          saferRewrite: { type: 'string' },
          verdict: { type: 'string' },
          botReviews: {
            type: 'array',
            items: BOT_REVIEW_ITEM_SCHEMA,
          },
        },
        required: ['toneLabelIt', 'useWhenIt', 'reply', 'saferRewrite', 'verdict', 'botReviews'],
      },
    },
  },
  required: ['searchNoteIt', 'smartQueries', 'readyTemplates'],
} as const;

const X_SEARCH_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    searchNoteIt: { type: 'string' },
    opportunities: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          url: { type: 'string' },
          summaryIt: { type: 'string' },
          relevanceScore: { type: 'number' },
          suggestedReply: { type: 'string' },
          saferRewrite: { type: 'string' },
          verdict: { type: 'string' },
          botReviews: {
            type: 'array',
            items: BOT_REVIEW_ITEM_SCHEMA,
          },
        },
        required: [
          'url',
          'summaryIt',
          'relevanceScore',
          'suggestedReply',
          'saferRewrite',
          'verdict',
          'botReviews',
        ],
      },
    },
  },
  required: ['searchNoteIt', 'opportunities'],
} as const;

const X_SINGLE_ANALYZE_SCHEMA = {
  type: 'object',
  properties: {
    draftReply: { type: 'string' },
    saferRewrite: { type: 'string' },
    verdict: { type: 'string' },
    summaryIt: { type: 'string' },
    botReviews: {
      type: 'array',
      items: BOT_REVIEW_ITEM_SCHEMA,
    },
  },
  required: ['draftReply', 'saferRewrite', 'verdict', 'summaryIt', 'botReviews'],
} as const;

const COMPLIANCE_SYSTEM_RULES = [
  'You are the APM Trading Lab 4-Bot Social Squad reviewing replies for X (Twitter):',
  '1) TREND_CALENDAR: checks topic relevance & timeliness (Gold/XAUUSD, FX, risk management, trading psychology, macro).',
  '2) COMMUNITY: checks human tone, value added, respectful dialogue (never salesy or robotic).',
  '3) COMPLIANCE [VETO]: enforces strict educational & X rules.',
  '4) SOCIAL_COORDINATOR: final verdict ("APPROVATO", "CAUTELA", or "BLOCCATO").',
  '',
  'MANDATORY RULES:',
  '- Write ALL bot notes (noteIt, summaryIt, searchNoteIt, labelIt, whyItWorksIt, toneLabelIt, useWhenIt) in very simple, clear, kid-proof Italian.',
  '- Write reply / suggestedReply / draftReply / saferRewrite strictly in the requested target language (en/it/es), under 240 characters (hard max 280), max 0 links (preferred), max 1-2 hashtags.',
  '- NEVER promise profits, win rates, guaranteed results, zero risk, or financial advice.',
  '- NEVER drop buy/sell signals, deposit amounts (€300/€500), 100% bonuses, or "DM me for signals".',
  '- NEVER invent fake tweet URLs, fake handles, or fake follower/view numbers.',
  '- NEVER use legacy domain apmtradinglab.com (if ever mentioning site, only apm-trading-lab.ai.studio — better: zero links in replies!).',
  '- If PU Prime is ever mentioned, cite ONLY PU Prime LLC (St. Vincent and the Grenadines, reg. 271 LLC 2020), non-EU/CONSOB, high CFD risk. Never Saint Lucia / 2023-00231.',
  '- For botRole use EXACTLY: "TREND_CALENDAR", "COMMUNITY", "COMPLIANCE", "SOCIAL_COORDINATOR".',
  '- For opinion use EXACTLY: "FAVORABLE", "CAUTION", "VETO".',
  '- For verdict use EXACTLY: "APPROVATO", "CAUTELA", "BLOCCATO".',
].join('\n');

export function sanitizeXSearchOpportunities(
  rawOpportunities: unknown,
  verifiedTargets: Array<{ url: string; title: string; kind: XOpportunityKind; handle: string }>
): XReplyOpportunity[] {
  const byUrl = new Map(verifiedTargets.map((t) => [t.url, t]));
  const rawList = Array.isArray(rawOpportunities) ? rawOpportunities : [];
  const seen = new Set<string>();
  const out: XReplyOpportunity[] = [];

  rawList.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const rec = entry as Record<string, unknown>;
    const normalizedUrl = sanitizeXUrl(clampText(rec.url, 300));
    if (!normalizedUrl) return;
    const target = byUrl.get(normalizedUrl);
    if (!target || seen.has(target.url)) return;
    seen.add(target.url);

    const suggestedReply = clampText(rec.suggestedReply, 320);
    const saferRewrite = clampText(rec.saferRewrite, 320);
    const compliance = evaluateXReplyCompliance(suggestedReply);
    const verdict = mergeBotVerdict(compliance.verdict, clampText(rec.verdict, 16).toUpperCase());
    const rawScore = Number(rec.relevanceScore);
    const relevanceScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 70;

    out.push({
      id: `xopp_${idx + 1}_${target.handle.replace(/[^A-Za-z0-9]/g, '').slice(0, 12)}`,
      kind: target.kind,
      handle: target.handle,
      title: target.title,
      url: target.url,
      summaryIt:
        clampText(rec.summaryIt, 300) ||
        'Discussione pubblica su X utile per lasciare una risposta educativa.',
      relevanceScore,
      suggestedReply,
      saferRewrite,
      verdict,
      botReviews: normalizeBotReviews(rec.botReviews, compliance, verdict),
      compliance,
    });
  });

  return out;
}

export function sanitizeSmartKitPayload(
  raw: Record<string, unknown>,
  req: XSearchRequest
): {
  searchNoteIt: string;
  smartQueries: XSmartQueryItem[];
  readyTemplates: XReadyReplyTemplate[];
} {
  const rawQueries = Array.isArray(raw.smartQueries) ? raw.smartQueries : [];
  const smartQueries: XSmartQueryItem[] = [];
  rawQueries.slice(0, 4).forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const rec = entry as Record<string, unknown>;
    const q = clampText(rec.query, 120).replace(/\s+/g, ' ');
    if (!q) return;
    const built = buildXSearchUrls(q, req.language);
    smartQueries.push({
      id: `xq_${idx + 1}`,
      labelIt: clampText(rec.labelIt, 70) || `Ricerca ${idx + 1}`,
      query: q,
      whyItWorksIt:
        clampText(rec.whyItWorksIt, 200) ||
        'Trova discussioni attive a cui aggiungere valore educativo.',
      livePostsUrl: built.livePostsUrl,
      topPostsUrl: built.topPostsUrl,
      pagesUrl: built.pagesUrl,
    });
  });

  if (smartQueries.length === 0) {
    const built = buildXSearchUrls(req.query, req.language);
    smartQueries.push({
      id: 'xq_fallback',
      labelIt: 'Ricerca diretta su X',
      query: built.effectiveQuery,
      whyItWorksIt: 'Apre subito i post più recenti e attivi sull’argomento scelto.',
      livePostsUrl: built.livePostsUrl,
      topPostsUrl: built.topPostsUrl,
      pagesUrl: built.pagesUrl,
    });
  }

  const rawTemplates = Array.isArray(raw.readyTemplates) ? raw.readyTemplates : [];
  const readyTemplates: XReadyReplyTemplate[] = [];
  rawTemplates.slice(0, 3).forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const rec = entry as Record<string, unknown>;
    const reply = clampText(rec.reply, 320);
    if (!reply) return;
    const saferRewrite = clampText(rec.saferRewrite, 320);
    const compliance = evaluateXReplyCompliance(reply);
    const verdict = mergeBotVerdict(compliance.verdict, clampText(rec.verdict, 16).toUpperCase());
    readyTemplates.push({
      id: `xtpl_${idx + 1}`,
      toneLabelIt: clampText(rec.toneLabelIt, 60) || `Replica ${idx + 1}`,
      useWhenIt:
        clampText(rec.useWhenIt, 180) ||
        'Usala sotto un post recente sull’argomento scelto.',
      reply,
      saferRewrite,
      verdict,
      botReviews: normalizeBotReviews(rec.botReviews, compliance, verdict),
      compliance,
    });
  });

  return {
    searchNoteIt:
      clampText(raw.searchNoteIt, 360) ||
      'Kit di ricerca live su X pronto con 3 bozze di risposta già controllate dai 4 Bot.',
    smartQueries,
    readyTemplates,
  };
}

async function generateSmartKit(
  ai: GoogleGenAI,
  normalized: XSearchRequest,
  targetLangLabel: string,
  toneDesc: string
): Promise<{
  searchNoteIt: string;
  smartQueries: XSmartQueryItem[];
  readyTemplates: XReadyReplyTemplate[];
}> {
  const prompt = [
    `Topic from user: "${normalized.query}"`,
    `Target reply language: ${targetLangLabel}`,
    `Preferred tone: ${toneDesc}`,
    `Focus: ${normalized.mode === 'pages' ? 'authoritative trading pages/accounts' : normalized.mode === 'posts' ? 'active live posts/threads' : 'both active posts and trading pages'}`,
    '',
    'Produce:',
    '1) searchNoteIt: 1-2 short kid-proof Italian sentences explaining how to use the direct X search buttons below and paste any live post into the analyzer if desired.',
    '2) smartQueries: 4 distinct, sharp X search queries (plain keywords, no "site:x.com", no fake handles) that surface real trading education discussions and pages on X, with short Italian labelIt and whyItWorksIt.',
    `3) readyTemplates: 3 distinct, natural, rule-compliant reply drafts in ${targetLangLabel} (<=230 chars, 0 links, max 1 hashtag) covering: (a) Educational insight, (b) Smart open question, (c) Concise risk/structure point. For each include saferRewrite and all 4 botReviews in simple Italian.`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-3.5-flash-lite',
    store: false,
    system_instruction: COMPLIANCE_SYSTEM_RULES,
    input: [{ type: 'text', text: prompt }],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: X_SMART_KIT_SCHEMA,
    },
  });

  const text = interaction.output_text?.trim() || '';
  if (!text) {
    throw new Error('I bot non hanno restituito il kit di ricerca X. Riprova tra poco.');
  }
  const parsed = JSON.parse(text) as Record<string, unknown>;
  return sanitizeSmartKitPayload(parsed, normalized);
}

async function requireOwner(req: Request): Promise<{ uid: string; email: string }> {
  if (!req.headers.authorization?.match(/^Bearer\s+\S+/i)) {
    const err = new Error('Accedi con il tuo account Google Owner per usare i bot di X.');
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

export function registerSocialXReplyRoutes(app: Express): void {
  const jsonParser = express.json({ limit: '128kb' });

  app.post('/api/social-monitor/x-search-replies', jsonParser, async (req: Request, res: Response) => {
    try {
      const user = await requireOwner(req);
      if (!checkRateLimit(user.uid)) {
        res.status(429).json({
          error: 'Troppe ricerche ravvicinate. Attendi qualche minuto e riprova.',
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

      const normalized = normalizeXSearchRequest(req.body);
      const directSearchUrls = buildXSearchUrls(normalized.query, normalized.language);
      const targetLangLabel =
        normalized.language === 'it'
          ? 'Italian'
          : normalized.language === 'es'
            ? 'Spanish'
            : 'English';
      const toneDesc =
        normalized.tone === 'domanda'
          ? 'curious, respectful open question that sparks conversation'
          : normalized.tone === 'dato_tecnico'
            ? 'concise educational market-structure or risk-math observation'
            : 'helpful, calm educational insight (no hype)';

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      let modeUsed: XSearchModeUsed = 'smart_kit';
      let fallbackReasonIt = '';
      let opportunities: XReplyOpportunity[] = [];
      let allCitations: GroundedCitation[] = [];

      if (normalized.useLiveWebSearch) {
        try {
          const modeHint =
            normalized.mode === 'posts'
              ? 'individual X posts/threads (URLs containing /status/)'
              : normalized.mode === 'pages'
                ? 'authoritative X profile pages (x.com/handle)'
                : 'both individual X posts/threads (/status/) and authoritative X profile pages (x.com/handle)';

          const searchPrompt = [
            `Search X (Twitter) using Google Search for real, publicly indexed ${modeHint} relevant to: "${normalized.query}" (language preference: ${targetLangLabel}).`,
            `Use queries like site:x.com ${normalized.query} or site:twitter.com ${normalized.query}.`,
            `Return up to 6 real X pages or post URLs that actually appear in Google Search results.`,
            `STRICT INTEGRITY: NEVER invent or guess X URLs, handles, or tweet text.`,
          ].join('\n');

          const searchInteraction = await ai.interactions.create({
            model: 'gemini-helium',
            store: false,
            generation_config: { thinking_level: 'low' },
            tools: [{ type: 'google_search' }],
            input: [{ type: 'text', text: searchPrompt }],
          });

          const groundedText = searchInteraction.output_text?.trim() || '';
          const annotationCitations = extractGroundedCitations(searchInteraction.steps);
          const fallbackTextCitations = extractXUrlsFromText(groundedText);
          allCitations = [
            ...annotationCitations,
            ...fallbackTextCitations.filter((c) => !annotationCitations.some((a) => a.url === c.url)),
          ].slice(0, 16);

          const verifiedTargets = filterVerifiedXCitations(allCitations, normalized.mode);
          if (verifiedTargets.length > 0) {
            const targetsSummary = verifiedTargets
              .map(
                (t, i) =>
                  `${i + 1}. [${t.kind}] ${t.handle} | title="${t.title}" | URL=${t.url}`
              )
              .join('\n');

            const reviewPrompt = [
              `Search query: "${normalized.query}"`,
              `Target reply language: ${targetLangLabel}`,
              `Desired tone: ${toneDesc}`,
              '',
              'Verified real X targets found by Google Search (copy exact URL verbatim):',
              targetsSummary,
              '',
              'Observed search context:',
              groundedText.slice(0, 4000),
              '',
              `For EACH verified X target, give summaryIt (simple Italian), relevanceScore (0-100), suggestedReply (${targetLangLabel}, <=240 chars, 0 links), saferRewrite, verdict, and all 4 botReviews.`,
            ].join('\n');

            const reviewInteraction = await ai.interactions.create({
              model: 'gemini-3.5-flash-lite',
              store: false,
              system_instruction: COMPLIANCE_SYSTEM_RULES,
              input: [{ type: 'text', text: reviewPrompt }],
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: X_SEARCH_ANALYSIS_SCHEMA,
              },
            });

            const reviewText = reviewInteraction.output_text?.trim() || '';
            if (reviewText) {
              const parsed = JSON.parse(reviewText) as {
                searchNoteIt?: unknown;
                opportunities?: unknown;
              };
              opportunities = sanitizeXSearchOpportunities(parsed.opportunities, verifiedTargets);
              if (opportunities.length > 0) {
                modeUsed = 'live_google_search';
                const payload: XSearchResponse = {
                  searchedAtIso: new Date().toISOString(),
                  query: normalized.query,
                  language: normalized.language,
                  mode: normalized.mode,
                  tone: normalized.tone,
                  modeUsed,
                  directSearchUrls,
                  searchNoteIt:
                    clampText(parsed.searchNoteIt, 360) ||
                    `Trovate ${opportunities.length} pagine/discussioni reali su X e controllate dai 4 Bot.`,
                  opportunities,
                  smartQueries: [],
                  readyTemplates: [],
                  allCitations,
                };
                res.json({ success: true, result: payload });
                return;
              }
            }
          } else {
            fallbackReasonIt =
              'Google ha restituito pochi post X indicizzati in questo momento: ti ho preparato subito i link di ricerca diretta su X e 3 bozze controllate dai 4 Bot.';
          }
        } catch (searchErr) {
          if (isQuota429Error(searchErr)) {
            modeUsed = 'fallback_from_429';
            fallbackReasonIt =
              'La ricerca Google live ha superato la quota gratuita (429): sono passato automaticamente al Kit Affidabile con link diretti su X e 3 bozze controllate dai 4 Bot!';
          } else {
            fallbackReasonIt =
              'La ricerca Google live non è riuscita al momento: ti ho preparato subito i link diretti su X e 3 bozze controllate dai 4 Bot.';
          }
        }
      }

      // Reliable 1-call Smart Kit mode (works even when Google Search grounding quota is 429)
      const smartKit = await generateSmartKit(ai, normalized, targetLangLabel, toneDesc);
      const payload: XSearchResponse = {
        searchedAtIso: new Date().toISOString(),
        query: normalized.query,
        language: normalized.language,
        mode: normalized.mode,
        tone: normalized.tone,
        modeUsed,
        directSearchUrls,
        searchNoteIt: fallbackReasonIt || smartKit.searchNoteIt,
        opportunities,
        smartQueries: smartKit.smartQueries,
        readyTemplates: smartKit.readyTemplates,
        allCitations,
      };
      res.json({ success: true, result: payload });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });

  app.post('/api/social-monitor/x-analyze-reply', jsonParser, async (req: Request, res: Response) => {
    try {
      const user = await requireOwner(req);
      if (!checkRateLimit(user.uid)) {
        res.status(429).json({
          error: 'Troppe verifiche ravvicinate. Attendi qualche minuto e riprova.',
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

      const normalized = normalizeXAnalyzeRequest(req.body);
      if (!normalized.postText && !normalized.draftReply) {
        res.status(400).json({
          error: 'Incolla almeno il testo del post trovato su X oppure la tua bozza di risposta.',
        });
        return;
      }

      const targetLangLabel =
        normalized.language === 'it'
          ? 'Italian'
          : normalized.language === 'es'
            ? 'Spanish'
            : 'English';
      const toneDesc =
        normalized.tone === 'domanda'
          ? 'thoughtful open question'
          : normalized.tone === 'dato_tecnico'
            ? 'concise educational technical/risk note'
            : 'helpful, calm educational reply';

      const preCheck = normalized.draftReply
        ? evaluateXReplyCompliance(normalized.draftReply)
        : null;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const prompt = [
        `Author handle: ${normalized.authorHandle}`,
        normalized.postUrl ? `Post URL: ${normalized.postUrl}` : 'Post URL: not provided',
        `Target reply language: ${targetLangLabel}`,
        `Desired tone: ${toneDesc}`,
        '',
        'Original X post text:',
        normalized.postText || '(not provided — evaluate the draft reply directly)',
        '',
        normalized.draftReply
          ? `User draft reply to audit:\n${normalized.draftReply}\n\nKeep draftReply identical to the user draft so we can review it honestly. Provide a safer, cleaner, rule-compliant version in saferRewrite.`
          : `No draft reply provided yet: write a strong, natural, rule-compliant draftReply in ${targetLangLabel} (<=240 chars, 0 links) AND a second calm alternative in saferRewrite.`,
        preCheck && !preCheck.ok
          ? `\nDeterministic hard filter ALREADY flagged these blocking issues: ${preCheck.violations.join(' | ')}`
          : '',
        '',
        'Return the 4 bot reviews (TREND_CALENDAR, COMMUNITY, COMPLIANCE, SOCIAL_COORDINATOR), summaryIt in simple Italian, and verdict.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction: COMPLIANCE_SYSTEM_RULES,
        input: [{ type: 'text', text: prompt }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: X_SINGLE_ANALYZE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim() || '';
      if (!rawText) {
        res.status(502).json({
          error: 'I bot non hanno restituito il controllo. Riprova tra poco.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        draftReply?: unknown;
        saferRewrite?: unknown;
        verdict?: unknown;
        summaryIt?: unknown;
        botReviews?: unknown;
      };

      const finalDraft = normalized.draftReply || clampText(parsed.draftReply, 320);
      const saferRewrite = clampText(parsed.saferRewrite, 320);
      const compliance = evaluateXReplyCompliance(finalDraft);
      const verdict = mergeBotVerdict(
        compliance.verdict,
        clampText(parsed.verdict, 16).toUpperCase()
      );

      const responsePayload: XAnalyzeReplyResponse = {
        analyzedAtIso: new Date().toISOString(),
        postUrl: normalized.postUrl,
        authorHandle: normalized.authorHandle,
        draftReply: finalDraft,
        saferRewrite,
        verdict,
        summaryIt:
          clampText(parsed.summaryIt, 360) ||
          'Controllo completato dai 4 Bot prima della pubblicazione.',
        botReviews: normalizeBotReviews(parsed.botReviews, compliance, verdict),
        compliance,
      };
      res.json({ success: true, result: responsePayload });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });
}
