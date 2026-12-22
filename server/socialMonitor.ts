import { GoogleGenAI } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { verifyAuthenticatedFirebaseUser } from './botAccessVerifier.ts';

export type SocialPlatformId = 'instagram' | 'x' | 'youtube' | 'tiktok';
export type SocialMonitorLanguage = 'it' | 'en' | 'es';
export type SocialMonitorGoal = 'growth' | 'traffic_to_site' | 'engagement' | 'midas_room';
export type ActionPriority = 'high' | 'medium' | 'low';

export interface ConnectedSocialProfile {
  id: SocialPlatformId;
  label: string;
  handle: string;
  url: string;
}

export interface SocialProfileSnapshotInput {
  id: SocialPlatformId;
  handle?: string;
  followers?: string;
  postsCount?: string;
  avgViews?: string;
  recentTopics?: string;
  notes?: string;
}

export type SocialScanMode = 'lite_single_call' | 'live_web_search';

export interface SocialMonitorRequest {
  language: SocialMonitorLanguage;
  goal: SocialMonitorGoal;
  useLiveWebSearch: boolean;
  profiles: Array<ConnectedSocialProfile & SocialProfileSnapshotInput>;
  extraContext?: string;
}

export interface PublicProbeResult {
  id: SocialPlatformId;
  url: string;
  reachable: boolean;
  httpStatus?: number;
  title?: string;
  description?: string;
  note?: string;
}

export interface GroundedCitation {
  url: string;
  title?: string;
}

export interface PlatformAuditResult {
  id: SocialPlatformId;
  label: string;
  handle: string;
  url: string;
  visibilityStatus: 'public_indexed' | 'limited_access' | 'owner_metrics_only';
  healthScore: number;
  observedSummary: string;
  strengths: string[];
  gaps: string[];
  bestFormats: string[];
  postingCadence: string;
  nextActions: string[];
}

export interface ActionPlanItem {
  id: string;
  dayWindow: string;
  platform: SocialPlatformId | 'all';
  priority: ActionPriority;
  title: string;
  description: string;
  expectedImpact: string;
  contentIdea: string;
}

export interface SocialActionPlanReport {
  analyzedAtIso: string;
  goal: SocialMonitorGoal;
  language: SocialMonitorLanguage;
  scanMode: SocialScanMode;
  overallSummary: string;
  topBottleneck: string;
  quickWin: string;
  crossPlatformSynergy: string;
  platforms: PlatformAuditResult[];
  actionPlan: ActionPlanItem[];
  citations: GroundedCitation[];
  probes: PublicProbeResult[];
  groundingSummary: string;
}

export const DEFAULT_SOCIAL_MONITOR_PROFILES: ReadonlyArray<ConnectedSocialProfile> = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@apmtradinglab',
    url: 'https://www.instagram.com/apmtradinglab/',
  },
  {
    id: 'x',
    label: 'X (Twitter)',
    handle: '@apmtradinglab',
    url: 'https://x.com/apmtradinglab',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    handle: '@apmtradinglab',
    url: 'https://www.youtube.com/@apmtradinglab',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    handle: '@apmtradinglab',
    url: 'https://www.tiktok.com/@apmtradinglab',
  },
];

const VALID_LANGS = new Set<SocialMonitorLanguage>(['it', 'en', 'es']);
const VALID_GOALS = new Set<SocialMonitorGoal>([
  'growth',
  'traffic_to_site',
  'engagement',
  'midas_room',
]);
const VALID_PLATFORMS = new Set<SocialPlatformId>(['instagram', 'x', 'youtube', 'tiktok']);
const VALID_VISIBILITY = new Set<PlatformAuditResult['visibilityStatus']>([
  'public_indexed',
  'limited_access',
  'owner_metrics_only',
]);
const VALID_PRIORITIES = new Set<ActionPriority>(['high', 'medium', 'low']);

const BANNED_CLAIM_REGEX =
  /(?:\b100%\s*win\b|\bguaranteed\s*profit\b|\bprofitto\s*garantito\b|\bguadagno\s*sicuro\b|\bguadagni\s*garantiti\b|\bdouble\s*your\s*money\b|\braddoppia\s*i\s*soldi\b|\bzero\s*rischio\b|\bsenza\s*rischi\b|\brisk[-\s]?free\b|€\s*300\b|\b300\s*€|€\s*500\b|\b500\s*€|\bbonus\s*100%|100%\s*bonus\b)/gi;

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_SCANS = 10;
const rateBuckets = new Map<string, number[]>();

let latestSavedReport: SocialActionPlanReport | null = null;

function cleanApiKey(raw: string | undefined): string {
  return (raw || '').trim().replace(/^["']|["']$/g, '');
}

function clampText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function stripBannedClaims(text: string): string {
  return text
    .replace(BANNED_CLAIM_REGEX, '')
    .replace(/https?:\/\/(?:www\.)?apmtradinglab\.com/gi, 'https://apm-trading-lab.ai.studio')
    .replace(/(?<!@)\b(?:www\.)?apmtradinglab\.com\b/gi, 'apm-trading-lab.ai.studio')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function normalizeHandle(raw: unknown, fallback: string): string {
  const cleaned = clampText(raw, 48).replace(/^@+/, '').replace(/[^A-Za-z0-9._-]/g, '');
  return cleaned ? `@${cleaned}` : fallback;
}

export function buildProfileUrl(id: SocialPlatformId, handle: string): string {
  const bare = handle.replace(/^@+/, '');
  switch (id) {
    case 'instagram':
      return `https://www.instagram.com/${bare}/`;
    case 'x':
      return `https://x.com/${bare}`;
    case 'youtube':
      return `https://www.youtube.com/@${bare}`;
    case 'tiktok':
      return `https://www.tiktok.com/@${bare}`;
  }
}

export function normalizeSocialMonitorRequest(rawBody: unknown): SocialMonitorRequest {
  const body = (rawBody && typeof rawBody === 'object' ? rawBody : {}) as Record<string, unknown>;
  const langCandidate = clampText(body.language, 4).toLowerCase() as SocialMonitorLanguage;
  const language: SocialMonitorLanguage = VALID_LANGS.has(langCandidate) ? langCandidate : 'it';
  const goalCandidate = clampText(body.goal, 24) as SocialMonitorGoal;
  const goal: SocialMonitorGoal = VALID_GOALS.has(goalCandidate) ? goalCandidate : 'growth';

  const incoming = Array.isArray(body.profiles) ? body.profiles : [];
  const byId = new Map<SocialPlatformId, SocialProfileSnapshotInput>();
  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = clampText(rec.id, 16).toLowerCase() as SocialPlatformId;
    if (!VALID_PLATFORMS.has(id)) continue;
    byId.set(id, {
      id,
      handle: clampText(rec.handle, 48),
      followers: clampText(rec.followers, 40),
      postsCount: clampText(rec.postsCount, 40),
      avgViews: clampText(rec.avgViews, 40),
      recentTopics: clampText(rec.recentTopics, 320),
      notes: clampText(rec.notes, 320),
    });
  }

  const profiles = DEFAULT_SOCIAL_MONITOR_PROFILES.map((def) => {
    const snap = byId.get(def.id);
    const handle = normalizeHandle(snap?.handle, def.handle);
    return {
      ...def,
      handle,
      url: buildProfileUrl(def.id, handle),
      followers: snap?.followers || '',
      postsCount: snap?.postsCount || '',
      avgViews: snap?.avgViews || '',
      recentTopics: snap?.recentTopics || '',
      notes: snap?.notes || '',
    };
  });

  return {
    language,
    goal,
    useLiveWebSearch: body.useLiveWebSearch === true,
    profiles,
    extraContext: clampText(body.extraContext, 600),
  };
}

function decodeBasicHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractMetaTagsFromHtml(html: string): { title: string; description: string } {
  const sample = (html || '').slice(0, 60_000);
  const titleMatch = sample.match(/<title[^>]*>([^<]{1,220})<\/title>/i);
  const ogTitleMatch = sample.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{1,220})["']/i
  );
  const ogDescMatch =
    sample.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{1,420})["']/i) ||
    sample.match(/<meta[^>]+content=["']([^"']{1,420})["'][^>]+property=["']og:description["']/i) ||
    sample.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,420})["']/i) ||
    sample.match(/<meta[^>]+content=["']([^"']{1,420})["'][^>]+name=["']description["']/i);

  const rawTitle = ogTitleMatch?.[1] || titleMatch?.[1] || '';
  const rawDesc = ogDescMatch?.[1] || '';
  return {
    title: decodeBasicHtmlEntities(rawTitle).slice(0, 180),
    description: decodeBasicHtmlEntities(rawDesc).slice(0, 320),
  };
}

export function extractGroundedCitations(steps: unknown): GroundedCitation[] {
  if (!Array.isArray(steps)) return [];
  const seen = new Set<string>();
  const citations: GroundedCitation[] = [];

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        if (ann?.type === 'url_citation' && typeof ann.url === 'string' && /^https?:\/\//i.test(ann.url)) {
          const cleanUrl = ann.url.trim();
          if (seen.has(cleanUrl)) continue;
          seen.add(cleanUrl);
          citations.push({
            url: cleanUrl,
            ...(ann.title ? { title: String(ann.title).trim().slice(0, 120) } : {}),
          });
          if (citations.length >= 16) return citations;
        }
      }
    }
  }
  return citations;
}

export function buildSocialScanPrompt(req: SocialMonitorRequest, probes: PublicProbeResult[]): string {
  const profileLines = req.profiles.map((p) => {
    const probe = probes.find((x) => x.id === p.id);
    const ownerStats = [
      p.followers ? `follower=${p.followers}` : '',
      p.postsCount ? `post=${p.postsCount}` : '',
      p.avgViews ? `views=${p.avgViews}` : '',
      p.recentTopics ? `temi=${p.recentTopics}` : '',
      p.notes ? `note=${p.notes}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    const probeText = probe?.reachable
      ? `HTTP ${probe.httpStatus} · title="${probe.title || 'n/d'}" · desc="${probe.description || 'n/d'}"`
      : probe?.note || 'Non accessibile senza login';
    return `- ${p.label} ${p.handle} (${p.url})\n  Probe HTML: ${probeText}\n  Dati Owner: ${ownerStats || 'nessuno inserito'}`;
  });

  return [
    `Inspect the following 4 connected social media accounts for the brand APM Trading Lab (educational multi-market trading platform, website https://apm-trading-lab.ai.studio/).`,
    `Use Google Search and URL context to check what is publicly visible and indexed right now for each exact profile (bio, content style, topics, posting visibility, discoverability, branding consistency).`,
    `If a profile is not publicly indexed or blocked behind login, state that clearly — NEVER invent follower counts, engagement numbers, or fake post titles.`,
    ``,
    `Profiles to check:`,
    ...profileLines,
    req.extraContext ? `\nAdditional owner context: ${req.extraContext}` : '',
    ``,
    `Produce a factual, concise per-platform observation report in ${req.language === 'en' ? 'English' : req.language === 'es' ? 'Spanish' : 'Italian'}.`,
  ]
    .filter(Boolean)
    .join('\n');
}

const ACTION_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    overallSummary: { type: 'string' },
    topBottleneck: { type: 'string' },
    quickWin: { type: 'string' },
    crossPlatformSynergy: { type: 'string' },
    platforms: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          visibilityStatus: { type: 'string' },
          healthScore: { type: 'number' },
          observedSummary: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          gaps: { type: 'array', items: { type: 'string' } },
          bestFormats: { type: 'array', items: { type: 'string' } },
          postingCadence: { type: 'string' },
          nextActions: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'id',
          'visibilityStatus',
          'healthScore',
          'observedSummary',
          'strengths',
          'gaps',
          'bestFormats',
          'postingCadence',
          'nextActions',
        ],
      },
    },
    actionPlan: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          dayWindow: { type: 'string' },
          platform: { type: 'string' },
          priority: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          expectedImpact: { type: 'string' },
          contentIdea: { type: 'string' },
        },
        required: [
          'id',
          'dayWindow',
          'platform',
          'priority',
          'title',
          'description',
          'expectedImpact',
          'contentIdea',
        ],
      },
    },
  },
  required: [
    'overallSummary',
    'topBottleneck',
    'quickWin',
    'crossPlatformSynergy',
    'platforms',
    'actionPlan',
  ],
} as const;

export function buildActionPlanPrompt(
  req: SocialMonitorRequest,
  groundedObservations: string,
  probes: PublicProbeResult[]
): { systemInstruction: string; userPrompt: string } {
  const goalLabels: Record<SocialMonitorGoal, string> = {
    growth: 'Rapid organic follower & audience growth across Instagram, X, YouTube, and TikTok',
    traffic_to_site: 'Drive qualified visitors to https://apm-trading-lab.ai.studio/ using tracked UTMs',
    engagement: 'Increase saves, shares, watch time, replies, and community trust',
    midas_room: 'Guide interested viewers toward the official MIDAS MARKET Telegram bot onboarding (NEVER mention deposit amounts or bonuses in public social posts)',
  };

  const langLabel = req.language === 'en' ? 'English' : req.language === 'es' ? 'Spanish' : 'Italian';

  const systemInstruction = [
    `You are the Head of Social Growth & Content Strategy inside the APM Trading Lab Bots Hub.`,
    `Write strictly in ${langLabel}.`,
    `Analyze the 4 connected profiles honestly based on the live web scan observations, HTML probe data, and any Owner-provided stats.`,
    `CRITICAL INTEGRITY RULES:`,
    `- NEVER invent follower counts, exact views, or fake post metrics that were not observed or provided.`,
    `- NEVER mention deposit amounts (€300, €500), 100% deposit bonuses, guaranteed profits, or zero-risk claims.`,
    `- Use ONLY https://apm-trading-lab.ai.studio/ when referencing the website (never apmtradinglab.com).`,
    `- Keep visibilityStatus strictly to one of: "public_indexed", "limited_access", "owner_metrics_only".`,
    `- Keep healthScore between 0 and 100 reflecting discoverability, branding readiness, and data completeness.`,
    `- Return all 4 platforms ("instagram", "x", "youtube", "tiktok") and a concrete 7-day actionPlan with 6 to 8 prioritized tasks.`,
    `- Keep priority strictly to one of: "high", "medium", "low".`,
    `- Keep actionPlan.platform to one of: "instagram", "x", "youtube", "tiktok", "all".`,
  ].join('\n');

  const ownerDetails = req.profiles
    .map((p) => {
      const probe = probes.find((x) => x.id === p.id);
      const stats = [
        p.followers && `followers=${p.followers}`,
        p.postsCount && `posts=${p.postsCount}`,
        p.avgViews && `avgViews=${p.avgViews}`,
        p.recentTopics && `recentTopics=${p.recentTopics}`,
        p.notes && `notes=${p.notes}`,
      ]
        .filter(Boolean)
        .join(', ');
      return `${p.label} ${p.handle} (${p.url}) | probeReachable=${Boolean(probe?.reachable)} | ownerStats=${stats || 'none'}`;
    })
    .join('\n');

  const userPrompt = [
    `Primary goal: ${goalLabels[req.goal]}`,
    ``,
    `Connected accounts:`,
    ownerDetails,
    req.extraContext ? `\nOwner extra context: ${req.extraContext}` : '',
    ``,
    `Live grounded scan observations:`,
    groundedObservations.slice(0, 6000),
    ``,
    `Now produce the structured JSON audit and 7-day prioritized action plan.`,
  ]
    .filter(Boolean)
    .join('\n');

  return { systemInstruction, userPrompt };
}

export function buildProbeObservationsSummary(
  req: SocialMonitorRequest,
  probes: PublicProbeResult[]
): string {
  return req.profiles
    .map((p) => {
      const probe = probes.find((x) => x.id === p.id);
      const probeSummary = probe?.reachable
        ? `Public HTML probe HTTP ${probe.httpStatus}: title="${probe.title || 'n/a'}", description="${probe.description || 'n/a'}"`
        : `Public HTML probe limited (${probe?.note || 'login/bot wall'})`;
      const ownerStats = [
        p.followers && `followers=${p.followers}`,
        p.postsCount && `posts=${p.postsCount}`,
        p.avgViews && `avgViews=${p.avgViews}`,
        p.recentTopics && `recentTopics=${p.recentTopics}`,
        p.notes && `notes=${p.notes}`,
      ]
        .filter(Boolean)
        .join(' | ');
      return `- ${p.label} ${p.handle} (${p.url}): ${probeSummary}. Owner metrics: ${ownerStats || 'none provided'}.`;
    })
    .join('\n');
}

export function formatGeminiApiError(err: unknown): { statusCode: number; message: string } {
  const rawStatus =
    typeof (err as { status?: number; statusCode?: number } | null)?.status === 'number'
      ? (err as { status: number }).status
      : typeof (err as { statusCode?: number } | null)?.statusCode === 'number'
        ? (err as { statusCode: number }).statusCode
        : 0;
  const rawMessage = err instanceof Error ? err.message : String(err || '');
  const lower = rawMessage.toLowerCase();

  if (
    rawStatus === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('rate limit')
  ) {
    return {
      statusCode: 429,
      message:
        'Quota API Gemini temporaneamente esaurita (errore 429). Attendi 1 minuto e riprova in Modalità Leggera (1 chiamata AI), oppure attiva la fatturazione / aggiorna la chiave API in Settings > Secrets (verifica i limiti su aistudio.google.com/rate-limit).',
    };
  }

  if (
    rawStatus === 403 ||
    lower.includes('permission_denied') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      statusCode: rawStatus === 400 ? 400 : 403,
      message:
        'Chiave API Gemini non valida o senza permessi per questo modello. Controlla o seleziona la chiave in Settings > Secrets.',
    };
  }

  return {
    statusCode: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    message: rawMessage || 'Errore durante l’analisi AI dei social collegati.',
  };
}

function sanitizeStringArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  const out: string[] = [];
  for (const item of val) {
    const clean = stripBannedClaims(clampText(item, maxLen));
    if (clean) out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function sanitizeSocialActionPlan(
  raw: Record<string, unknown>,
  req: SocialMonitorRequest,
  citations: GroundedCitation[],
  probes: PublicProbeResult[],
  groundingSummary: string,
  nowIso = new Date().toISOString()
): SocialActionPlanReport {
  const rawPlatforms = Array.isArray(raw.platforms) ? raw.platforms : [];
  const byId = new Map<SocialPlatformId, Record<string, unknown>>();
  for (const entry of rawPlatforms) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const id = clampText(rec.id, 16).toLowerCase() as SocialPlatformId;
    if (VALID_PLATFORMS.has(id)) {
      byId.set(id, rec);
    }
  }

  const platforms: PlatformAuditResult[] = req.profiles.map((profile) => {
    const rec = byId.get(profile.id) || {};
    const rawVis = clampText(rec.visibilityStatus, 28) as PlatformAuditResult['visibilityStatus'];
    const visibilityStatus = VALID_VISIBILITY.has(rawVis) ? rawVis : 'limited_access';
    const rawScore = Number(rec.healthScore);
    const healthScore = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : 50;
    return {
      id: profile.id,
      label: profile.label,
      handle: profile.handle,
      url: profile.url,
      visibilityStatus,
      healthScore,
      observedSummary:
        stripBannedClaims(clampText(rec.observedSummary, 500)) ||
        'Profilo collegato: visibilità pubblica limitata dal social o in attesa di indicizzazione.',
      strengths: sanitizeStringArray(rec.strengths, 4, 180),
      gaps: sanitizeStringArray(rec.gaps, 4, 180),
      bestFormats: sanitizeStringArray(rec.bestFormats, 4, 120),
      postingCadence: stripBannedClaims(clampText(rec.postingCadence, 120)) || '3–5 contenuti / settimana',
      nextActions: sanitizeStringArray(rec.nextActions, 4, 220),
    };
  });

  const rawActions = Array.isArray(raw.actionPlan) ? raw.actionPlan : [];
  const actionPlan: ActionPlanItem[] = [];
  rawActions.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const rec = entry as Record<string, unknown>;
    const title = stripBannedClaims(clampText(rec.title, 120));
    if (!title) return;
    const platCandidate = clampText(rec.platform, 16).toLowerCase();
    const platform: ActionPlanItem['platform'] =
      platCandidate === 'all' || VALID_PLATFORMS.has(platCandidate as SocialPlatformId)
        ? (platCandidate as ActionPlanItem['platform'])
        : 'all';
    const prioCandidate = clampText(rec.priority, 12).toLowerCase() as ActionPriority;
    const priority: ActionPriority = VALID_PRIORITIES.has(prioCandidate) ? prioCandidate : 'medium';
    actionPlan.push({
      id: clampText(rec.id, 40) || `act_${idx + 1}`,
      dayWindow: stripBannedClaims(clampText(rec.dayWindow, 36)) || `Giorno ${Math.min(7, idx + 1)}`,
      platform,
      priority,
      title,
      description: stripBannedClaims(clampText(rec.description, 320)),
      expectedImpact: stripBannedClaims(clampText(rec.expectedImpact, 180)),
      contentIdea: stripBannedClaims(clampText(rec.contentIdea, 240)),
    });
  });

  return {
    analyzedAtIso: nowIso,
    goal: req.goal,
    language: req.language,
    scanMode: req.useLiveWebSearch ? 'live_web_search' : 'lite_single_call',
    overallSummary: stripBannedClaims(clampText(raw.overallSummary, 700)),
    topBottleneck: stripBannedClaims(clampText(raw.topBottleneck, 280)),
    quickWin: stripBannedClaims(clampText(raw.quickWin, 280)),
    crossPlatformSynergy: stripBannedClaims(clampText(raw.crossPlatformSynergy, 420)),
    platforms,
    actionPlan: actionPlan.slice(0, 10),
    citations,
    probes,
    groundingSummary: stripBannedClaims(groundingSummary.slice(0, 1800)),
  };
}

async function probePublicProfile(profile: ConnectedSocialProfile): Promise<PublicProbeResult> {
  try {
    const resp = await fetch(profile.url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; APMTradingLabBot/1.0; +https://apm-trading-lab.ai.studio/)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(6000),
    });
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (!resp.ok) {
      return {
        id: profile.id,
        url: profile.url,
        reachable: false,
        httpStatus: resp.status,
        note: `Accesso diretto bloccato (HTTP ${resp.status})`,
      };
    }
    if (!contentType.includes('text/html')) {
      return {
        id: profile.id,
        url: profile.url,
        reachable: true,
        httpStatus: resp.status,
        note: 'Pagina raggiunta (risposta non HTML)',
      };
    }
    const html = await resp.text();
    const meta = extractMetaTagsFromHtml(html);
    return {
      id: profile.id,
      url: profile.url,
      reachable: true,
      httpStatus: resp.status,
      title: meta.title,
      description: meta.description,
    };
  } catch {
    return {
      id: profile.id,
      url: profile.url,
      reachable: false,
      note: 'Timeout o accesso limitato dal social',
    };
  }
}

function checkRateLimit(uid: string): boolean {
  const now = Date.now();
  const prev = (rateBuckets.get(uid) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_SCANS) {
    rateBuckets.set(uid, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(uid, prev);
  return true;
}

export function registerSocialMonitorRoutes(app: Express): void {
  const jsonParser = express.json({ limit: '128kb' });

  app.get('/api/social-monitor/profiles', (_req: Request, res: Response) => {
    res.json({
      success: true,
      profiles: DEFAULT_SOCIAL_MONITOR_PROFILES,
      latestReport: latestSavedReport,
    });
  });

  app.post('/api/social-monitor/analyze', jsonParser, async (req: Request, res: Response) => {
    try {
      if (!req.headers.authorization?.match(/^Bearer\s+\S+/i)) {
        res.status(401).json({
          error: 'Accesso richiesto: effettua il login con Google per analizzare i social.',
        });
        return;
      }
      const user = await verifyAuthenticatedFirebaseUser(req.headers.authorization);
      if (!checkRateLimit(user.uid)) {
        res.status(429).json({
          error: 'Troppi scan ravvicinati. Attendi qualche minuto e riprova.',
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

      const normalized = normalizeSocialMonitorRequest(req.body);
      const probes = await Promise.all(normalized.profiles.map((p) => probePublicProfile(p)));

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      let groundedObservations = '';
      let citations: GroundedCitation[] = [];

      if (normalized.useLiveWebSearch) {
        // Optional Live Web Search mode (uses more Gemini quota)
        const scanPrompt = buildSocialScanPrompt(normalized, probes);
        const scanInteraction = await ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          generation_config: { thinking_level: 'low' },
          tools: [{ type: 'google_search' }, { type: 'url_context' }],
          input: [{ type: 'text', text: scanPrompt }],
        });

        groundedObservations = scanInteraction.output_text?.trim() || '';
        citations = extractGroundedCitations(scanInteraction.steps);

        if (!groundedObservations) {
          res.status(502).json({
            error: 'La scansione web AI non ha restituito osservazioni utili. Riprova tra poco.',
          });
          return;
        }
      } else {
        // Default lightweight single-call mode: free HTML metadata probes + 1 fast Flash Lite JSON call
        groundedObservations = buildProbeObservationsSummary(normalized, probes);
      }

      // Structured JSON audit & 7-day prioritized action plan (single fast Flash Lite call)
      const { systemInstruction, userPrompt } = buildActionPlanPrompt(
        normalized,
        groundedObservations,
        probes
      );
      const planInteraction = await ai.interactions.create({
        model: 'gemini-3.5-flash-lite',
        store: false,
        system_instruction: systemInstruction,
        input: [{ type: 'text', text: userPrompt }],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ACTION_PLAN_SCHEMA,
        },
      });

      const planText = planInteraction.output_text?.trim() || '';
      if (!planText) {
        res.status(502).json({
          error: 'Il modello AI non ha restituito un piano d’azione valido. Riprova.',
        });
        return;
      }

      const parsed = JSON.parse(planText) as Record<string, unknown>;
      const report = sanitizeSocialActionPlan(
        parsed,
        normalized,
        citations,
        probes,
        groundedObservations
      );
      latestSavedReport = report;
      res.json({ success: true, report });
    } catch (err) {
      const formatted = formatGeminiApiError(err);
      res.status(formatted.statusCode).json({ error: formatted.message });
    }
  });
}
