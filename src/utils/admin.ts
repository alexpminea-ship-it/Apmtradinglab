import type {
  AppLanguage,
  OwnerAnalyticsSummary,
  OwnerUserRecord,
  TrackableSection,
  TrackingEventRecord,
} from '../types/trading.ts';

export const OWNER_ADMIN_EMAIL = 'alex.p.minea@gmail.com';
export const SUPPORT_EMAIL = 'support@apmtradinglab.com';

export const PREAUTHORIZED_DELEGATED_VIEWERS: ReadonlyArray<{
  email: string;
  label: string;
}> = [
  { email: 'riccardocavallantirc@gmail.com', label: 'Riccardo' },
  { email: 'qwertypaolo27@gmail.com', label: 'Paolo' },
];

export function isPreauthorizedDelegatedEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return PREAUTHORIZED_DELEGATED_VIEWERS.some((entry) => entry.email === clean);
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isOwnerAdmin(
  user:
    | { email?: string | null; emailVerified?: boolean | null }
    | null
    | undefined
): boolean {
  if (!user || !user.emailVerified || typeof user.email !== 'string') {
    return false;
  }
  return user.email.trim().toLowerCase() === OWNER_ADMIN_EMAIL;
}

export function normalizeDelegateEmail(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.trim().toLowerCase();
  if (clean.length < 5 || clean.length > 160) return null;
  if (!SIMPLE_EMAIL_REGEX.test(clean)) return null;
  if (!/^[a-z0-9._+\-@]+$/.test(clean)) return null;
  return clean;
}

/**
 * Deterministic injective encoding compatible with Firestore document ID rules
 * (`^[a-zA-Z0-9_-]+$`, max 128 chars). Must match `encodeEmailKey()` in firestore.rules.
 */
export function encodeDelegatedEmailId(email: string): string {
  const normalized = email.trim().toLowerCase();
  return normalized
    .replace(/_/g, '_U_')
    .replace(/@/g, '_A_')
    .replace(/\./g, '_D_')
    .replace(/-/g, '_H_')
    .replace(/\+/g, '_P_');
}

export function summarizeOwnerAnalytics(
  events: TrackingEventRecord[],
  users: OwnerUserRecord[]
): OwnerAnalyticsSummary {
  const uniqueVisitorSet = new Set<string>();
  const languageCounts: Record<AppLanguage, number> = {
    it: 0,
    en: 0,
    es: 0,
  };
  const deviceCounts = { desktop: 0, mobile: 0 };
  const sectionCounts: Record<TrackableSection, number> = {
    dashboard: 0,
    analisi: 0,
    calcolatore: 0,
    strategia: 0,
    journal: 0,
    social: 0,
    academy: 0,
    broker: 0,
    account: 0,
    legale: 0,
    impostazioni: 0,
    waitlist: 0,
    bot_preview: 0,
    referral: 0,
    premium: 0,
  };
  const partnerMap = new Map<string, number>();

  let totalVisits = 0;
  let totalPartnerClicks = 0;
  let totalStrategiesSaved = 0;

  for (const ev of events) {
    if (ev.visitorId) {
      uniqueVisitorSet.add(ev.visitorId);
    }
    if (ev.eventType === 'visit') {
      totalVisits += 1;
      if (ev.language in languageCounts) {
        languageCounts[ev.language] += 1;
      }
      if (ev.deviceType === 'mobile') {
        deviceCounts.mobile += 1;
      } else {
        deviceCounts.desktop += 1;
      }
      if (ev.section in sectionCounts) {
        sectionCounts[ev.section] += 1;
      }
    } else if (ev.eventType === 'section_view') {
      if (ev.section in sectionCounts) {
        sectionCounts[ev.section] += 1;
      }
    } else if (ev.eventType === 'partner_click') {
      totalPartnerClicks += 1;
      const label = ev.detail.trim() || 'Partner';
      partnerMap.set(label, (partnerMap.get(label) ?? 0) + 1);
    } else if (ev.eventType === 'strategy_saved') {
      totalStrategiesSaved += 1;
    }
  }

  const partnerClickBreakdown = Array.from(partnerMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalVisits,
    uniqueVisitors: uniqueVisitorSet.size,
    totalRegisteredUsers: users.length,
    totalPartnerClicks,
    totalStrategiesSaved,
    languageCounts,
    deviceCounts,
    sectionCounts,
    partnerClickBreakdown,
  };
}

export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ');
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsvDocument(
  headers: string[],
  rows: Array<Array<string | number | boolean>>
): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(',')
  );
  return [headerLine, ...bodyLines].join('\n');
}
