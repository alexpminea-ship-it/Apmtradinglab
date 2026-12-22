export type XReplyVerdict = 'APPROVATO' | 'CAUTELA' | 'BLOCCATO';
export type XOpportunityKind = 'post' | 'page' | 'search';
export type XReplyTone = 'educativo' | 'domanda' | 'dato_tecnico';
export type XReplyLanguage = 'en' | 'it' | 'es';
export type XSearchMode = 'posts' | 'pages' | 'both';

export type XReviewBotRole =
  | 'TREND_CALENDAR'
  | 'COMMUNITY'
  | 'COMPLIANCE'
  | 'SOCIAL_COORDINATOR';

export interface XBotReviewEntry {
  botRole: XReviewBotRole;
  botName: string;
  opinion: 'FAVORABLE' | 'CAUTION' | 'VETO';
  noteIt: string;
}

export interface XReplyComplianceCheckItem {
  id: string;
  labelIt: string;
  passed: boolean;
  severity: 'block' | 'warn';
  detailIt: string;
}

export interface XReplyComplianceResult {
  ok: boolean;
  verdict: XReplyVerdict;
  charCount: number;
  maxChars: number;
  hashtagCount: number;
  urlCount: number;
  violations: string[];
  warnings: string[];
  checks: XReplyComplianceCheckItem[];
}

export const X_MAX_REPLY_CHARS = 280;
const X_URL_WEIGHTED_LEN = 23;

const ALLOWED_X_HOSTS = new Set([
  'x.com',
  'www.x.com',
  'mobile.x.com',
  'twitter.com',
  'www.twitter.com',
  'mobile.twitter.com',
]);

const RESERVED_X_PATHS = new Set([
  'home',
  'explore',
  'notifications',
  'messages',
  'bookmarks',
  'lists',
  'communities',
  'settings',
  'search',
  'i',
  'intent',
  'share',
  'tos',
  'privacy',
  'about',
  'login',
  'signup',
]);

const BLOCKED_CLAIM_RULES: Array<{ id: string; regex: RegExp; reasonIt: string }> = [
  {
    id: 'profit_promise',
    regex:
      /(?:\b(?:100%\s*win|sure\s*win|guaranteed\s*profits?|profitto\s*garantito|profitti\s*garantiti|guadagno\s*sicuro|guadagni\s*sicuri|guadagni\s*garantiti|ganancias?\s*garantizadas?|double\s*your\s*money|raddoppia\s*i\s*soldi|get\s*rich\s*quick|diventa\s*ricco|soldi\s*facili|rendimento\s*fisso)\b|\+\d{2,4}%\s*(?:roi|return|monthly|weekly|profit))/i,
    reasonIt: 'Contiene una promessa di guadagno o percentuale irreale (vietato).',
  },
  {
    id: 'risk_free',
    regex: /\b(zero\s*rischio|senza\s*rischi|risk[-\s]?free|sin\s*riesgo|zero\s*loss|no\s*loss)\b/i,
    reasonIt: 'Sostiene assenza di rischio (vietato per CFD/Forex).',
  },
  {
    id: 'signals_or_advice',
    regex:
      /\b(buy\s+now|sell\s+now|strong\s+buy\s+signal|strong\s+sell\s+signal|free\s+signals?\s+dm|guaranteed\s+signals?|compra\s+ora|vendi\s+ora|segnali\s*garantiti|consulenza\s*finanziaria\s*personalizzata|managed\s*account|gestione\s*conto|copy\s*my\s*trades\s*for\s*profit)\b/i,
    reasonIt: 'Sembra consulenza finanziaria o vendita di segnali direzionali (vietato).',
  },
  {
    id: 'dm_spam_or_deposit',
    regex:
      /\b(dm\s+me\s+(?:for|to)\s+(?:signals?|money|profit|join|vip|deposit)|scrivimi\s+in\s+dm|mandami\s+dm|send\s+money|invia\s+soldi|€\s*300|300\s*€|€\s*500|500\s*€|bonus\s*100%|100%\s*(?:deposit\s*)?bonus|whatsapp\s*\+\d{6,})\b/i,
    reasonIt: 'Contiene invito spam in DM, cifre di deposito o bonus vietati.',
  },
  {
    id: 'wrong_pu_prime_entity',
    regex: /\b(saint\s*lucia|st\.?\s*lucia|2023-00231)\b/i,
    reasonIt: 'Cita l’entità broker errata (Saint Lucia / 2023-00231). Per i link APM vale solo PU Prime LLC St. Vincent (271 LLC 2020).',
  },
  {
    id: 'legacy_domain',
    regex: /(?:https?:\/\/)?(?:www\.)?apmtradinglab\.com\b/i,
    reasonIt: 'Usa il vecchio dominio apmtradinglab.com invece di apm-trading-lab.ai.studio.',
  },
];

const WARN_CLAIM_RULES: Array<{ id: string; regex: RegExp; reasonIt: string }> = [
  {
    id: 'broker_mention',
    regex: /\b(pu\s*prime|broker\s+link|referral\s+link|open\s+an\s+account|apri\s+un\s+conto)\b/i,
    reasonIt:
      'Cita un broker o link di apertura conto: su X in replica a freddo è più sicuro restare educativi. Se menzioni PU Prime ricorda LLC St. Vincent (271 LLC 2020), non EU/CONSOB e rischio CFD.',
  },
  {
    id: 'aggressive_cta',
    regex: /\b(click\s+now|join\s+now|limited\s+spots|last\s+chance|clicca\s+subito|posti\s+limitati|ultima\s+occasione)\b/i,
    reasonIt: 'Tono commerciale troppo urgente: in una replica su X rischia di sembrare spam.',
  },
];

export const X_TOPIC_PRESETS: ReadonlyArray<{
  id: string;
  labelIt: string;
  query: string;
}> = [
  { id: 'xauusd', labelIt: 'Oro (XAUUSD)', query: 'XAUUSD gold trading risk management' },
  { id: 'eurusd', labelIt: 'Forex (EURUSD)', query: 'EURUSD forex trading journal analysis' },
  { id: 'risk', labelIt: 'Gestione Rischio', query: 'trading risk management position sizing stop loss' },
  { id: 'psych', labelIt: 'Psicologia Trading', query: 'trading psychology discipline overtrading' },
  { id: 'macro', labelIt: 'Macro (CPI/Fed)', query: 'FOMC CPI forex gold market reaction' },
  { id: 'beginner', labelIt: 'Errori Principianti', query: 'beginner trading mistakes checklist demo account' },
];

export function computeXWeightedLength(text: string): number {
  const normalized = (text || '').trim();
  if (!normalized) return 0;
  const withoutUrls = normalized.replace(/https?:\/\/\S+/gi, (match) =>
    'x'.repeat(Math.min(match.length, X_URL_WEIGHTED_LEN))
  );
  // Count Unicode code points accurately
  return Array.from(withoutUrls).length;
}

export function sanitizeXUrl(rawUrl: string): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_X_HOSTS.has(host)) return null;
    // Always normalize to canonical https://x.com while keeping path & safe query params
    const path = parsed.pathname.replace(/\/{2,}/g, '/');
    const cleanParams = new URLSearchParams();
    for (const [k, v] of parsed.searchParams.entries()) {
      if (k === 'q' || k === 'f' || k === 'src' || k === 'lang') {
        cleanParams.set(k, v.slice(0, 180));
      }
    }
    const qs = cleanParams.toString();
    return `https://x.com${path}${qs ? `?${qs}` : ''}`;
  } catch {
    return null;
  }
}

export function classifyXUrl(rawUrl: string): {
  kind: XOpportunityKind;
  handle: string;
  normalizedUrl: string;
} | null {
  const normalizedUrl = sanitizeXUrl(rawUrl);
  if (!normalizedUrl) return null;
  const parsed = new URL(normalizedUrl);
  const parts = parsed.pathname.split('/').filter(Boolean);

  if (parts.length === 0) {
    return { kind: 'search', handle: '@x', normalizedUrl };
  }
  const first = parts[0].toLowerCase();
  if (first === 'search' || first === 'hashtag') {
    return { kind: 'search', handle: '#search', normalizedUrl };
  }
  if (RESERVED_X_PATHS.has(first)) {
    return null;
  }
  const handle = `@${parts[0].replace(/[^A-Za-z0-9_]/g, '').slice(0, 32)}`;
  if (!/^@[A-Za-z0-9_]{1,32}$/.test(handle)) return null;

  if (parts[1]?.toLowerCase() === 'status' && parts[2] && /^\d{5,24}$/.test(parts[2])) {
    return {
      kind: 'post',
      handle,
      normalizedUrl: `https://x.com/${parts[0]}/status/${parts[2]}`,
    };
  }
  return {
    kind: 'page',
    handle,
    normalizedUrl: `https://x.com/${parts[0]}`,
  };
}

export function buildXSearchUrls(
  rawQuery: string,
  language: XReplyLanguage
): {
  livePostsUrl: string;
  topPostsUrl: string;
  pagesUrl: string;
  effectiveQuery: string;
} {
  const baseQuery = (rawQuery || 'XAUUSD trading risk management')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 140);
  const langFilter = language ? ` lang:${language}` : '';
  const postQuery = `${baseQuery}${langFilter} -filter:retweets`;
  const userQuery = baseQuery;

  const makeUrl = (q: string, f: 'live' | 'top' | 'user') => {
    const params = new URLSearchParams({ q, src: 'typed_query', f });
    return `https://x.com/search?${params.toString()}`;
  };

  return {
    livePostsUrl: makeUrl(postQuery, 'live'),
    topPostsUrl: makeUrl(postQuery, 'top'),
    pagesUrl: makeUrl(userQuery, 'user'),
    effectiveQuery: baseQuery,
  };
}

function hasExcessiveAllCaps(text: string): boolean {
  const letters = text.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length < 24) return false;
  const upper = letters.replace(/[^A-ZÀ-Ý]/g, '').length;
  return upper / letters.length > 0.65;
}

export function evaluateXReplyCompliance(replyText: string): XReplyComplianceResult {
  const text = (replyText || '').trim();
  const charCount = computeXWeightedLength(text);
  const hashtags = text.match(/#[A-Za-z0-9_]+/g) ?? [];
  const urls = text.match(/https?:\/\/\S+/gi) ?? [];

  const violations: string[] = [];
  const warnings: string[] = [];
  const checks: XReplyComplianceCheckItem[] = [];

  // 1. Non-empty check
  const nonEmpty = text.length >= 10;
  if (!nonEmpty) {
    violations.push('Risposta troppo corta o vuota (scrivi almeno 10 caratteri utili).');
  }
  checks.push({
    id: 'length_min',
    labelIt: 'Testo significativo',
    passed: nonEmpty,
    severity: 'block',
    detailIt: nonEmpty ? 'OK, ha un contenuto leggibile.' : 'Scrivi almeno 10 caratteri.',
  });

  // 2. X 280-char limit
  const underLimit = charCount <= X_MAX_REPLY_CHARS;
  if (!underLimit) {
    violations.push(`Supera il limite di X (${charCount}/${X_MAX_REPLY_CHARS} caratteri).`);
  }
  checks.push({
    id: 'length_max',
    labelIt: 'Limite X (280 caratteri)',
    passed: underLimit,
    severity: 'block',
    detailIt: `${charCount}/${X_MAX_REPLY_CHARS} caratteri`,
  });

  // 3. Hard blocked claims
  const blockedHits: string[] = [];
  for (const rule of BLOCKED_CLAIM_RULES) {
    if (rule.regex.test(text)) {
      blockedHits.push(rule.reasonIt);
      violations.push(rule.reasonIt);
    }
  }
  checks.push({
    id: 'no_banned_claims',
    labelIt: 'Zero promesse, segnali o spam DM',
    passed: blockedHits.length === 0,
    severity: 'block',
    detailIt:
      blockedHits.length === 0
        ? 'Nessuna frase vietata trovata.'
        : blockedHits[0],
  });

  // 4. PU Prime accurate disclosure guard if mentioned
  const mentionsPuPrime = /\bpu\s*prime\b/i.test(text);
  const mentionsAccuratePuPrimeEntity =
    /271\s*llc\s*2020/i.test(text) && /vincent/i.test(text);
  if (mentionsPuPrime && !mentionsAccuratePuPrimeEntity) {
    warnings.push(
      'Se nomini PU Prime in pubblico specifica che è PU Prime LLC (St. Vincent, 271 LLC 2020), non EU/CONSOB e che i CFD sono ad alto rischio.'
    );
  }
  checks.push({
    id: 'pu_prime_rule',
    labelIt: 'Regole broker (PU Prime)',
    passed: !mentionsPuPrime || mentionsAccuratePuPrimeEntity,
    severity: 'warn',
    detailIt: !mentionsPuPrime
      ? 'Nessun broker citato (scelta migliore per repliche pulite).'
      : mentionsAccuratePuPrimeEntity
        ? 'Entità St. Vincent 271 LLC 2020 riportata correttamente.'
        : 'Manca riferimento St. Vincent 271 LLC 2020 / rischio CFD.',
  });

  // 5. Anti-spam hashtags & links
  const tooManyHashtags = hashtags.length > 2;
  const tooManyUrls = urls.length > 1;
  if (tooManyHashtags) {
    warnings.push(`Troppi hashtag (${hashtags.length}). Su X in replica restane a max 2.`);
  }
  if (tooManyUrls) {
    violations.push(`Troppi link nella stessa replica (${urls.length}). Max 1 link (meglio 0 nelle repliche).`);
  }
  checks.push({
    id: 'anti_spam_links',
    labelIt: 'Anti-spam (link e hashtag)',
    passed: !tooManyHashtags && !tooManyUrls,
    severity: tooManyUrls ? 'block' : 'warn',
    detailIt: `${urls.length} link · ${hashtags.length} hashtag (consigliato: 0 link, max 2 hashtag)`,
  });

  // 6. All caps & soft warning rules
  const shouting = hasExcessiveAllCaps(text);
  if (shouting) {
    warnings.push('Troppe MAIUSCOLE: sembra urlato o spam.');
  }
  for (const rule of WARN_CLAIM_RULES) {
    if (rule.regex.test(text) && !(rule.id === 'broker_mention' && mentionsPuPrime && mentionsAccuratePuPrimeEntity)) {
      warnings.push(rule.reasonIt);
    }
  }
  checks.push({
    id: 'tone_clean',
    labelIt: 'Tono umano e non aggressivo',
    passed: !shouting && warnings.length === 0,
    severity: 'warn',
    detailIt:
      !shouting && warnings.length === 0
        ? 'Tono naturale ed educativo.'
        : 'Verifica tono o riferimenti promozionali prima di inviare.',
  });

  const verdict: XReplyVerdict =
    violations.length > 0 ? 'BLOCCATO' : warnings.length > 0 ? 'CAUTELA' : 'APPROVATO';

  return {
    ok: violations.length === 0,
    verdict,
    charCount,
    maxChars: X_MAX_REPLY_CHARS,
    hashtagCount: hashtags.length,
    urlCount: urls.length,
    violations: Array.from(new Set(violations)),
    warnings: Array.from(new Set(warnings)),
    checks,
  };
}

export function mergeBotVerdict(
  deterministicVerdict: XReplyVerdict,
  aiVerdict: unknown
): XReplyVerdict {
  const rank: Record<XReplyVerdict, number> = {
    APPROVATO: 0,
    CAUTELA: 1,
    BLOCCATO: 2,
  };
  const parsedAi: XReplyVerdict =
    aiVerdict === 'BLOCCATO' || aiVerdict === 'CAUTELA' || aiVerdict === 'APPROVATO'
      ? aiVerdict
      : 'CAUTELA';
  return rank[deterministicVerdict] >= rank[parsedAi]
    ? deterministicVerdict
    : parsedAi;
}
