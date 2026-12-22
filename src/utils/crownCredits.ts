export type CrownLevel = 'Bronze' | 'Silver' | 'Gold' | 'King';

export type LedgerSource = 'referral' | 'personal' | 'admin_reversal' | 'admin_grant';

export type LedgerStatus = 'approved' | 'pending_review' | 'revoked';

export type ReferralStatus = 'verified' | 'pending_review' | 'blocked' | 'revoked';

export type ReferralRiskFlag =
  | 'none'
  | 'same_uid'
  | 'same_email'
  | 'same_device'
  | 'ip_rate'
  | 'velocity';

export type CrownCreditReason =
  | 'referral_signup_referrer'
  | 'referral_signup_invitee'
  | 'referral_email_verified'
  | 'referral_academy_mod1'
  | 'referral_telegram_or_profile'
  | 'referral_checklist_complete'
  | 'personal_academy_mod1'
  | 'personal_checklist'
  | 'admin_reversal'
  | 'admin_grant';

export interface CrownCreditRule {
  reason: Exclude<CrownCreditReason, 'admin_reversal' | 'admin_grant'>;
  delta: number;
  source: Exclude<LedgerSource, 'admin_reversal' | 'admin_grant'>;
  labelEn: string;
  labelIt: string;
  descriptionEn: string;
  oneTimePerReferral: boolean;
}

export const MAX_REFERRAL_CREDITS = 4000;

export const CROWN_CREDIT_RULES: Record<
  Exclude<CrownCreditReason, 'admin_reversal' | 'admin_grant'>,
  CrownCreditRule
> = {
  referral_signup_referrer: {
    reason: 'referral_signup_referrer',
    delta: 100,
    source: 'referral',
    labelEn: 'Friend joined free via your link',
    labelIt: 'Amico registrato gratis dal tuo link',
    descriptionEn: 'Awarded once when a referred friend creates a free account.',
    oneTimePerReferral: true,
  },
  referral_signup_invitee: {
    reason: 'referral_signup_invitee',
    delta: 50,
    source: 'referral',
    labelEn: 'Welcome Crown Credits',
    labelIt: 'Crown Credits di benvenuto',
    descriptionEn: 'Welcome credits granted once when joining through an invite link.',
    oneTimePerReferral: true,
  },
  referral_email_verified: {
    reason: 'referral_email_verified',
    delta: 50,
    source: 'referral',
    labelEn: 'Friend verified email',
    labelIt: 'Amico ha verificato email',
    descriptionEn: 'Awarded once after your invited friend verifies their email address.',
    oneTimePerReferral: true,
  },
  referral_academy_mod1: {
    reason: 'referral_academy_mod1',
    delta: 200,
    source: 'referral',
    labelEn: 'Friend completed Academy Module 1',
    labelIt: 'Amico ha completato Academy Modulo 1',
    descriptionEn: 'Awarded once when your friend finishes the core Academy fundamentals module.',
    oneTimePerReferral: true,
  },
  referral_telegram_or_profile: {
    reason: 'referral_telegram_or_profile',
    delta: 100,
    source: 'referral',
    labelEn: 'Friend joined Telegram or completed profile',
    labelIt: 'Amico su Telegram o profilo completato',
    descriptionEn: 'Awarded once when your friend completes their profile or joins demo Telegram.',
    oneTimePerReferral: true,
  },
  referral_checklist_complete: {
    reason: 'referral_checklist_complete',
    delta: 50,
    source: 'referral',
    labelEn: 'Friend completed pre-trade checklist',
    labelIt: 'Amico ha completato la checklist pre-trade',
    descriptionEn: 'Awarded once when your friend completes the full discipline checklist.',
    oneTimePerReferral: true,
  },
  personal_academy_mod1: {
    reason: 'personal_academy_mod1',
    delta: 100,
    source: 'personal',
    labelEn: 'Personal Academy Module 1',
    labelIt: 'Academy Modulo 1 personale',
    descriptionEn: 'Personal learning milestone (separate from referral credits).',
    oneTimePerReferral: false,
  },
  personal_checklist: {
    reason: 'personal_checklist',
    delta: 25,
    source: 'personal',
    labelEn: 'Personal Pre-Trade Checklist',
    labelIt: 'Checklist Pre-Trade personale',
    descriptionEn: 'Personal discipline milestone (separate from referral credits).',
    oneTimePerReferral: false,
  },
};

export interface CrownLevelConfig {
  level: CrownLevel;
  minCredits: number;
  maxCredits: number | null;
  taglineEn: string;
  accentHex: string;
  badgeTextHex: string;
  borderClass: string;
}

export const CROWN_LEVELS: CrownLevelConfig[] = [
  {
    level: 'Bronze',
    minCredits: 0,
    maxCredits: 499,
    taglineEn: 'Foundation & core learning desk',
    accentHex: '#CD7F32',
    badgeTextHex: '#E5A970',
    borderClass: 'border-[#CD7F32]/40',
  },
  {
    level: 'Silver',
    minCredits: 500,
    maxCredits: 1499,
    taglineEn: 'Daily educational reports & advanced templates',
    accentHex: '#C0C8D4',
    badgeTextHex: '#E2E8F0',
    borderClass: 'border-[#C0C8D4]/45',
  },
  {
    level: 'Gold',
    minCredits: 1500,
    maxCredits: 3999,
    taglineEn: 'Demo bot breakdowns, extra case studies & custom alerts',
    accentHex: '#D4AF37',
    badgeTextHex: '#F5D77F',
    borderClass: 'border-[#D4AF37]/55',
  },
  {
    level: 'King',
    minCredits: 4000,
    maxCredits: null,
    taglineEn: 'Live Q&A reviews, early access & King profile badge',
    accentHex: '#F5D77F',
    badgeTextHex: '#FFF1B8',
    borderClass: 'border-[#F5D77F]/70',
  },
];

export const LEVEL_MIN_CREDITS: Record<CrownLevel, number> = {
  Bronze: 0,
  Silver: 500,
  Gold: 1500,
  King: 4000,
};

export const PREMIUM_TIER_ORDER: Record<CrownLevel, number> = {
  Bronze: 0,
  Silver: 1,
  Gold: 2,
  King: 3,
};

export type PremiumTier = 'Silver' | 'Gold' | 'King';

export interface PremiumUnlockItem {
  id: string;
  tier: PremiumTier;
  requiredCredits: number;
  titleEn: string;
  subtitleEn: string;
  descriptionEn: string;
  highlightsEn: string[];
  actionLabelEn: string;
  actionTarget: 'analisi' | 'journal' | 'academy' | 'bot_preview' | 'waitlist' | 'checklist' | 'alerts';
}

export const FREE_FEATURES_EN: Array<{
  title: string;
  detail: string;
}> = [
  {
    title: 'Academy Fundamentals & Quizzes',
    detail: 'Structured beginner-to-advanced educational lessons and knowledge checks.',
  },
  {
    title: 'Multi-Market Charts & Scanner',
    detail: 'Live price structure reading, confluence analyzer, and session clocks.',
  },
  {
    title: 'Risk Calculator & Pre-Trade Checklist',
    detail: 'Position sizing math and disciplined pre-execution safety steps.',
  },
  {
    title: 'Trading Journal & Strategy Builder',
    detail: 'Track demo/paper decisions, rules, and historical backtest simulations.',
  },
  {
    title: 'Demo Bot Preview & Public Telegram',
    detail: 'Transparent educational bot preview with virtual paper execution.',
  },
];

export const PREMIUM_CATALOG: PremiumUnlockItem[] = [
  {
    id: 'silver_daily_report',
    tier: 'Silver',
    requiredCredits: 500,
    titleEn: 'Daily Educational Gold & Forex Report',
    subtitleEn: 'Key levels · Macro calendar · Volatility notes',
    descriptionEn:
      'Structured morning briefing covering key structural levels on XAUUSD and major FX pairs, high-impact events, volatility windows, and conditions to avoid.',
    highlightsEn: [
      'Key intraday & H4 support/resistance zones',
      'Macro news blackout windows (CPI, NFP, central banks)',
      'Clear "what to avoid today" discipline checklist',
    ],
    actionLabelEn: 'Open Markets Desk',
    actionTarget: 'analisi',
  },
  {
    id: 'silver_journal_template',
    tier: 'Silver',
    requiredCredits: 500,
    titleEn: 'Advanced Journal Template & Weekly Plan',
    subtitleEn: 'Structured review · Weekly rules · Drawdown guard',
    descriptionEn:
      'Downloadable & interactive weekly review template focused on execution discipline, emotional tagging, R-multiple consistency, and weekly error prevention.',
    highlightsEn: [
      'Weekly session-by-session planning grid',
      'Emotion & rule-adherence tracking matrix',
      'Copyable educational review scorecard',
    ],
    actionLabelEn: 'Open Trading Journal',
    actionTarget: 'journal',
  },
  {
    id: 'silver_premium_checklist',
    tier: 'Silver',
    requiredCredits: 500,
    titleEn: 'Saveable Premium Pre-Trade Checklist',
    subtitleEn: 'Multi-factor filter · Saved per session',
    descriptionEn:
      'Extended institutional pre-trade checklist with custom notes saved to your profile so every demo trade is vetted consistently before execution.',
    highlightsEn: [
      'Trend, liquidity, R:R, macro & mindset gates',
      'Auto-saved session checklist history',
      'Exportable discipline log for your journal',
    ],
    actionLabelEn: 'Open Checklist',
    actionTarget: 'checklist',
  },
  {
    id: 'gold_demo_bot_breakdown',
    tier: 'Gold',
    requiredCredits: 1500,
    titleEn: 'Detailed Demo Bot Decision Breakdown',
    subtitleEn: 'Paper trades on live data · Risk/Guardian vetoes',
    descriptionEn:
      'Full transparent log showing how the demo bot committee debates each setup on live quotes with virtual funds, including Risk/Guardian vetoes and lessons learned.',
    highlightsEn: [
      'Why a setup was approved or vetoed by Risk/Guardian',
      'Paper-trade post-mortems (virtual funds only)',
      'Weekly recurring errors & parameter lessons',
    ],
    actionLabelEn: 'Open Bot Preview',
    actionTarget: 'bot_preview',
  },
  {
    id: 'gold_extra_academy',
    tier: 'Gold',
    requiredCredits: 1500,
    titleEn: 'Extra Academy Case Studies & Backtests',
    subtitleEn: 'Real charts · Drawdown recovery · Psychology',
    descriptionEn:
      'Deep-dive annotated case studies covering real market reversals, drawdown management math, emotional tilt recovery, and commented historical backtests.',
    highlightsEn: [
      'Annotated losing & winning trade walkthroughs',
      'Drawdown recovery & risk-of-ruin drills',
      'Trading psychology frameworks under pressure',
    ],
    actionLabelEn: 'Open Academy',
    actionTarget: 'academy',
  },
  {
    id: 'gold_custom_alerts',
    tier: 'Gold',
    requiredCredits: 1500,
    titleEn: 'Custom Instrument & Watchlist Alerts',
    subtitleEn: 'Key price zones · Personalized watchlist',
    descriptionEn:
      'Configure focused educational alerts on your preferred Gold, Forex, Index, or Crypto levels without staring at charts all day.',
    highlightsEn: [
      'Save custom above/below price levels',
      'Organize a priority watchlist desk',
      'Educational alert workflow synced to your account',
    ],
    actionLabelEn: 'Manage Alerts',
    actionTarget: 'alerts',
  },
  {
    id: 'king_live_qa',
    tier: 'King',
    requiredCredits: 4000,
    titleEn: 'Live Educational Q&A & Chart Reviews',
    subtitleEn: 'Interactive sessions · Structural chart reviews',
    descriptionEn:
      'Priority access to live educational sessions reviewing community demo setups, market structure, and disciplined risk workflows (no financial advice).',
    highlightsEn: [
      'Submit demo charts for educational feedback',
      'Live Q&A on discipline, psychology & backtesting',
      'Replay summaries kept inside your hub',
    ],
    actionLabelEn: 'Priority Hub',
    actionTarget: 'waitlist',
  },
  {
    id: 'king_early_access',
    tier: 'King',
    requiredCredits: 4000,
    titleEn: 'Early Access to New Features & Demo Bots',
    subtitleEn: 'First wave labs · Experimental tools',
    descriptionEn:
      'Test upcoming educational modules, strategy simulations, and next-generation demo bot environments before public release.',
    highlightsEn: [
      'Early access to beta lab releases',
      'Direct input on upcoming educational tools',
      'Sandbox demo bot previews ahead of schedule',
    ],
    actionLabelEn: 'Explore Bot Lab',
    actionTarget: 'bot_preview',
  },
  {
    id: 'king_profile_badge',
    tier: 'King',
    requiredCredits: 4000,
    titleEn: 'Public King Profile Badge & Priority',
    subtitleEn: 'Winged gold crest · Leaderboard highlight',
    descriptionEn:
      'Display the exclusive winged gold King emblem across your public profile, leaderboard ranking, and priority queue for community events and waitlist waves.',
    highlightsEn: [
      'Winged gold King SVG crest on profile & rankings',
      'Priority waitlist wave & community event seating',
      'Verified contribution badge (zero cash value)',
    ],
    actionLabelEn: 'View Priority Status',
    actionTarget: 'waitlist',
  },
];

export interface PointsLedgerRecord {
  id: string;
  user_id: string;
  delta: number;
  reason: CrownCreditReason;
  source: LedgerSource;
  ref_user_id: string;
  ref_label_masked: string;
  status: LedgerStatus;
  ref_entry_id?: string;
  note?: string;
  fingerprint_hash?: string;
  created_at_iso: string;
}

export interface ReferralMilestones {
  signup: boolean;
  email_verified: boolean;
  academy_mod1: boolean;
  telegram_or_profile: boolean;
  checklist: boolean;
}

export interface ReferralRecord {
  id: string;
  referrer_uid: string;
  referrer_code: string;
  invitee_uid: string;
  invitee_masked: string;
  status: ReferralStatus;
  risk_flag: ReferralRiskFlag;
  milestones: ReferralMilestones;
  fingerprint_hash: string;
  created_at_iso: string;
  updated_at_iso: string;
}

export interface UserLevelRecord {
  user_id: string;
  display_name_masked: string;
  referral_code: string;
  total_credits: number;
  referral_credits: number;
  personal_credits: number;
  level: CrownLevel;
  is_blocked: boolean;
  invited_count: number;
  notify_opt_in: boolean;
  notify_channel: 'none' | 'email' | 'telegram';
  public_badge: boolean;
  updated_at_iso: string;
}

export interface PremiumUnlockRecord {
  id: string;
  user_id: string;
  item_id: string;
  required_tier: PremiumTier;
  required_credits: number;
  unlocked_at_iso: string;
}

export interface CrownSummary {
  totalCredits: number;
  referralCredits: number;
  personalCredits: number;
  pendingCredits: number;
  revokedCredits: number;
  level: CrownLevel;
  levelConfig: CrownLevelConfig;
  nextLevel: CrownLevel | null;
  nextLevelConfig: CrownLevelConfig | null;
  creditsToNextLevel: number;
  progressPct: number;
  unlockedPremiumCount: number;
  nextPremiumItem: PremiumUnlockItem | null;
  creditsToNextPremium: number;
}

export function sanitizeIdSegment(raw: string, maxLen = 40): string {
  const clean = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '');
  return clean.slice(0, maxLen) || 'unknown';
}

export function makeReferralDocId(referrerUid: string, inviteeUid: string): string {
  return `ref_${sanitizeIdSegment(referrerUid, 44)}_${sanitizeIdSegment(inviteeUid, 44)}`.slice(
    0,
    120
  );
}

export function makeLedgerEntryId(
  reason: CrownCreditReason,
  userId: string,
  refUserId: string,
  suffix?: string
): string {
  const base = `ld_${sanitizeIdSegment(reason, 28)}_${sanitizeIdSegment(userId, 32)}_${sanitizeIdSegment(refUserId || 'self', 32)}`;
  if (suffix) {
    return `${base}_${sanitizeIdSegment(suffix, 16)}`.slice(0, 128);
  }
  return base.slice(0, 128);
}

export function makePremiumUnlockId(userId: string, itemId: string): string {
  return `unl_${sanitizeIdSegment(userId, 48)}_${sanitizeIdSegment(itemId, 48)}`.slice(0, 120);
}

export function getLevelFromCredits(credits: number): CrownLevel {
  const safe = Math.max(0, Math.floor(Number.isFinite(credits) ? credits : 0));
  if (safe >= 4000) return 'King';
  if (safe >= 1500) return 'Gold';
  if (safe >= 500) return 'Silver';
  return 'Bronze';
}

export function getLevelConfig(level: CrownLevel): CrownLevelConfig {
  return CROWN_LEVELS.find((c) => c.level === level) ?? CROWN_LEVELS[0];
}

export function getNextLevelConfig(level: CrownLevel): CrownLevelConfig | null {
  const idx = CROWN_LEVELS.findIndex((c) => c.level === level);
  if (idx < 0 || idx >= CROWN_LEVELS.length - 1) return null;
  return CROWN_LEVELS[idx + 1];
}

export function computeCrownSummaryFromLedger(
  entries: PointsLedgerRecord[]
): CrownSummary {
  let referralApproved = 0;
  let personalApproved = 0;
  let reversalSum = 0;
  let pendingCredits = 0;
  let revokedCredits = 0;

  for (const entry of entries) {
    const delta = Number.isFinite(entry.delta) ? Math.trunc(entry.delta) : 0;
    if (entry.status === 'pending_review') {
      if (delta > 0) pendingCredits += delta;
      continue;
    }
    if (entry.status === 'revoked') {
      if (delta > 0) revokedCredits += delta;
      else if (entry.source === 'admin_reversal') {
        reversalSum += delta;
        revokedCredits += Math.abs(delta);
      }
      continue;
    }
    // approved
    if (entry.source === 'admin_reversal' || delta < 0) {
      reversalSum += delta;
    } else if (entry.source === 'personal') {
      personalApproved += delta;
    } else {
      referralApproved += delta;
    }
  }

  const rawTotal = referralApproved + personalApproved + reversalSum;
  const totalCredits = Math.max(0, rawTotal);
  const referralCredits = Math.max(0, referralApproved + reversalSum);
  const personalCredits = Math.max(0, personalApproved);

  const level = getLevelFromCredits(totalCredits);
  const levelConfig = getLevelConfig(level);
  const nextLevelConfig = getNextLevelConfig(level);

  let progressPct = 100;
  let creditsToNextLevel = 0;
  if (nextLevelConfig) {
    const span = nextLevelConfig.minCredits - levelConfig.minCredits;
    const within = Math.max(0, totalCredits - levelConfig.minCredits);
    progressPct = span > 0 ? Math.min(100, Math.round((within / span) * 100)) : 100;
    creditsToNextLevel = Math.max(0, nextLevelConfig.minCredits - totalCredits);
  }

  const unlockedPremiumCount = PREMIUM_CATALOG.filter(
    (item) => totalCredits >= item.requiredCredits
  ).length;
  const nextPremiumItem =
    PREMIUM_CATALOG.find((item) => totalCredits < item.requiredCredits) ?? null;
  const creditsToNextPremium = nextPremiumItem
    ? Math.max(0, nextPremiumItem.requiredCredits - totalCredits)
    : 0;

  return {
    totalCredits,
    referralCredits,
    personalCredits,
    pendingCredits,
    revokedCredits,
    level,
    levelConfig,
    nextLevel: nextLevelConfig ? nextLevelConfig.level : null,
    nextLevelConfig,
    creditsToNextLevel,
    progressPct,
    unlockedPremiumCount,
    nextPremiumItem,
    creditsToNextPremium,
  };
}

export function canUnlockPremiumItem(
  totalCredits: number,
  item: PremiumUnlockItem
): boolean {
  return Math.max(0, totalCredits) >= item.requiredCredits;
}

export function getUnlockedItemsForLevel(level: CrownLevel): PremiumUnlockItem[] {
  const rank = PREMIUM_TIER_ORDER[level];
  return PREMIUM_CATALOG.filter((item) => PREMIUM_TIER_ORDER[item.tier] <= rank);
}

/**
 * Privacy-first masking: NEVER exposes full email addresses or surnames.
 * Example: "Marco Rossi" -> "Ma*** R.", "alex.minea@gmail.com" -> "al***"
 */
export function maskDisplayName(
  rawName?: string | null,
  emailFallback?: string | null
): string {
  const cleanName = String(rawName ?? '')
    .trim()
    .replace(/@.*/, '')
    .replace(/\s+/g, ' ');
  if (cleanName.length >= 2) {
    const parts = cleanName.split(' ');
    const first = parts[0];
    const maskedFirst =
      first.length <= 2 ? `${first[0]}*` : `${first.slice(0, 2)}***`;
    if (parts.length >= 2 && parts[1].length > 0) {
      return `${maskedFirst} ${parts[1][0].toUpperCase()}.`;
    }
    return maskedFirst;
  }
  const emailPrefix = String(emailFallback ?? '')
    .trim()
    .split('@')[0]
    .replace(/[^a-zA-Z0-9]/g, '');
  if (emailPrefix.length >= 2) {
    return `${emailPrefix.slice(0, 2)}***`;
  }
  return 'Tr***';
}

export function normalizeEmailForHash(email: string | null | undefined): string {
  const clean = String(email ?? '').trim().toLowerCase();
  if (!clean.includes('@')) return '';
  const [localRaw, domainRaw] = clean.split('@');
  const domain = (domainRaw || '').trim();
  let local = (localRaw || '').split('+')[0];
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.replace(/\./g, '');
  }
  return `${local}@${domain}`;
}

/**
 * Stable non-PII hash (FNV-1a 64-bit hex) used for device fingerprint comparison
 * and normalized email duplicate detection without storing raw emails in referral records.
 */
export function computeStableHashHex(input: string): string {
  const s = String(input ?? '').trim().toLowerCase();
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i * 17);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export function getBrowserDeviceFingerprintHash(): string {
  if (typeof window === 'undefined') return 'srv_000000000000';
  try {
    const stored = window.localStorage.getItem('apm_device_fp_v1');
    if (stored && /^[a-f0-9]{16}$/.test(stored)) return stored;
    const nav = window.navigator;
    const screenInfo = typeof window.screen !== 'undefined'
      ? `${window.screen.width}x${window.screen.height}x${window.screen.colorDepth}`
      : '0x0';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
    const entropy = `${nav.userAgent || ''}|${nav.language || ''}|${screenInfo}|${tz}|${Math.random().toString(36).slice(2, 10)}`;
    const hash = computeStableHashHex(entropy);
    window.localStorage.setItem('apm_device_fp_v1', hash);
    return hash;
  } catch {
    return computeStableHashHex('fallback_fp');
  }
}

export function evaluateReferralRisk(params: {
  referrerUid: string;
  inviteeUid: string;
  referrerEmailHash?: string;
  inviteeEmailHash?: string;
  referrerDeviceHash?: string;
  inviteeDeviceHash?: string;
  ipRateExceeded?: boolean;
  velocityExceeded?: boolean;
}): {
  status: ReferralStatus;
  riskFlag: ReferralRiskFlag;
  ledgerStatus: LedgerStatus;
  messageIt: string;
  messageEn: string;
} {
  if (
    params.referrerUid &&
    params.inviteeUid &&
    params.referrerUid === params.inviteeUid
  ) {
    return {
      status: 'blocked',
      riskFlag: 'same_uid',
      ledgerStatus: 'revoked',
      messageIt: 'Auto-referral bloccato: stesso account.',
      messageEn: 'Self-referral blocked: same account.',
    };
  }
  if (
    params.referrerEmailHash &&
    params.inviteeEmailHash &&
    params.referrerEmailHash === params.inviteeEmailHash
  ) {
    return {
      status: 'blocked',
      riskFlag: 'same_email',
      ledgerStatus: 'revoked',
      messageIt: 'Auto-referral bloccato: stessa email normalizzata.',
      messageEn: 'Self-referral blocked: same normalized email.',
    };
  }
  if (
    params.referrerDeviceHash &&
    params.inviteeDeviceHash &&
    params.referrerDeviceHash !== 'srv_000000000000' &&
    params.referrerDeviceHash === params.inviteeDeviceHash
  ) {
    return {
      status: 'pending_review',
      riskFlag: 'same_device',
      ledgerStatus: 'pending_review',
      messageIt: 'In revisione: stesso dispositivo rilevato.',
      messageEn: 'Under review: same device fingerprint detected.',
    };
  }
  if (params.ipRateExceeded) {
    return {
      status: 'pending_review',
      riskFlag: 'ip_rate',
      ledgerStatus: 'pending_review',
      messageIt: 'In revisione: troppi inviti recenti dallo stesso IP.',
      messageEn: 'Under review: unusual signup rate from this IP.',
    };
  }
  if (params.velocityExceeded) {
    return {
      status: 'pending_review',
      riskFlag: 'velocity',
      ledgerStatus: 'pending_review',
      messageIt: 'In revisione: velocità di registrazione anomala.',
      messageEn: 'Under review: unusual referral velocity detected.',
    };
  }
  return {
    status: 'verified',
    riskFlag: 'none',
    ledgerStatus: 'approved',
    messageIt: 'Referral verificato.',
    messageEn: 'Referral verified.',
  };
}

export function buildXShareHref(url: string): string {
  const text =
    'Explore APM Trading Lab — free educational trading academy, risk calculator, and demo desk. Join free and unlock Crown Credits:';
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

export function buildEmailShareHref(url: string, code: string): string {
  const subject = 'Join me on APM Trading Lab (Free Educational Desk)';
  const body = `Hi!\n\nI am using APM Trading Lab to study charts, risk management, and demo execution.\nJoin free with my personal invite link (${code}):\n${url}\n\nEducational only — no money, no deposit bonus, trading involves risk.`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function getLedgerReasonLabel(
  reason: CrownCreditReason,
  lang: 'en' | 'it' = 'en'
): string {
  if (reason === 'admin_reversal') {
    return lang === 'it' ? 'Revoca Crown Credits (Admin)' : 'Crown Credits Reversal (Admin)';
  }
  if (reason === 'admin_grant') {
    return lang === 'it' ? 'Assegnazione Crown Credits (Admin)' : 'Crown Credits Grant (Admin)';
  }
  const rule = CROWN_CREDIT_RULES[reason];
  if (!rule) return reason;
  return lang === 'it' ? rule.labelIt : rule.labelEn;
}

export const REFERRAL_DISCLAIMER_EN =
  'Educational only. Demo/paper results where applicable. Crown Credits have zero cash value, are non-transferable, cannot be converted to money, and may be revoked in case of abuse. No deposit or broker account is required to invite friends. No profit promises. Trading involves risk.';

export const FORBIDDEN_REFERRAL_TERMS = [
  'cash bonus',
  'deposit bonus',
  'rebate',
  'guaranteed profit',
  'profit guaranteed',
  'free money',
  'withdraw credits',
  '300€',
  '€300',
];

export function hasForbiddenFinancialPromise(text: string): boolean {
  const lower = String(text ?? '').toLowerCase();
  return FORBIDDEN_REFERRAL_TERMS.some((term) => lower.includes(term));
}
