import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  ActivePresenceRecord,
  AppLanguage,
  PresenceSection,
} from '../types/trading';
import {
  getOrCreateSessionId,
  getOrCreateVisitorId,
} from './trackingService';
import {
  countryCodeToFlag,
  formatCountryLabel,
  resolveVisitorGeo,
  sanitizeCountryCode,
} from './visitorGeoService';
import {
  detectClientEnvironment,
  normalizeTrafficChannel,
  readOrCaptureEntryAttribution,
  sanitizeShortText,
} from '../utils/visitorTelemetry';

export { countryCodeToFlag, formatCountryLabel };

const COLLECTION = 'active_presence';

/** Heartbeat sent every 15s while tab is visible (responsive live tracking). */
export const PRESENCE_HEARTBEAT_MS = 15_000;

/** A session is considered actively online if seen within the last 45 seconds. */
export const PRESENCE_ACTIVE_WINDOW_MS = 45_000;

/** Recently-left visitors remain visible in the recent list for 15 minutes. */
export const PRESENCE_RECENT_WINDOW_MS = 15 * 60_000;

const SESSION_CREATED_KEY = 'apm_presence_created_v1';

const VALID_SECTIONS: ReadonlySet<PresenceSection> = new Set([
  'dashboard',
  'analisi',
  'calcolatore',
  'strategia',
  'journal',
  'social',
  'academy',
  'broker',
  'account',
  'legale',
  'impostazioni',
  'waitlist',
  'bot_preview',
  'referral',
  'premium',
  'bot',
  'owner',
]);

let sessionCreatedInMemory = false;

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function sanitizeDisplayName(raw: string | undefined, isAuth: boolean, visitorId: string): string {
  const cleaned = String(raw ?? '').trim().slice(0, 60);
  if (cleaned.length >= 2) return cleaned;
  if (isAuth) return 'Utente Registrato';
  const suffix = visitorId.slice(-4).toUpperCase();
  return `Visitatore #${suffix}`;
}

export async function sendPresenceHeartbeat(input: {
  section: PresenceSection;
  language: AppLanguage;
  displayName?: string;
}): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const sessionId = getOrCreateSessionId();
  const visitorId = getOrCreateVisitorId();
  const currentUser = auth.currentUser;
  const isAuthenticated = Boolean(currentUser?.uid);
  const userId = isAuthenticated && currentUser ? currentUser.uid : 'guest';
  const displayName = sanitizeDisplayName(
    input.displayName || currentUser?.displayName || currentUser?.email?.split('@')[0],
    isAuthenticated,
    visitorId
  );
  const safeSection: PresenceSection = VALID_SECTIONS.has(input.section)
    ? input.section
    : 'dashboard';
  const safeLang: AppLanguage =
    input.language === 'en' || input.language === 'es' ? input.language : 'it';
  const env = detectClientEnvironment();
  const attribution = readOrCaptureEntryAttribution();
  const geo = await resolveVisitorGeo();
  const safeCountryCode = sanitizeCountryCode(geo.countryCode);
  const safeCountryName = formatCountryLabel(safeCountryCode, geo.countryName, 'it').slice(0, 56);
  const safeCity = sanitizeShortText(geo.city, 56);
  const safeRegion = sanitizeShortText(geo.region, 56);
  const safeReferrerHost = sanitizeShortText(attribution.referrerHost, 120) || 'direct';
  const safeUtmCampaign = sanitizeShortText(attribution.utmCampaign, 80);
  const safeRefCode = sanitizeShortText(attribution.refCode, 32);
  const safeOs = sanitizeShortText(env.os, 32);
  const safeBrowser = sanitizeShortText(env.browser, 32);
  const safeTimezone = sanitizeShortText(env.timezone, 64);

  const ref = doc(db, COLLECTION, sessionId);
  const updatePayload: Record<string, unknown> = {
    userId,
    displayName,
    isAuthenticated,
    section: safeSection,
    deviceType: env.deviceType,
    language: safeLang,
    countryCode: safeCountryCode,
    countryName: safeCountryName.length >= 2 ? safeCountryName : 'Sconosciuto',
    sourceChannel: attribution.sourceChannel,
    referrerHost: safeReferrerHost,
    lastSeenAt: serverTimestamp(),
  };

  if (safeCity) updatePayload.city = safeCity;
  if (safeRegion) updatePayload.region = safeRegion;
  if (safeUtmCampaign) updatePayload.utmCampaign = safeUtmCampaign;
  if (safeRefCode) updatePayload.refCode = safeRefCode;
  if (safeOs) updatePayload.os = safeOs;
  if (safeBrowser) updatePayload.browser = safeBrowser;
  if (safeTimezone) updatePayload.timezone = safeTimezone;

  let knownCreated = sessionCreatedInMemory;
  if (!knownCreated && typeof window !== 'undefined') {
    try {
      knownCreated = window.sessionStorage.getItem(SESSION_CREATED_KEY) === sessionId;
    } catch {
      knownCreated = false;
    }
  }

  const markCreated = () => {
    sessionCreatedInMemory = true;
    try {
      window.sessionStorage.setItem(SESSION_CREATED_KEY, sessionId);
    } catch {
      // ignore storage errors
    }
  };

  try {
    if (knownCreated) {
      await updateDoc(ref, updatePayload);
      sessionCreatedInMemory = true;
      return;
    }

    await setDoc(ref, {
      sessionId,
      visitorId,
      ...updatePayload,
      startedAt: serverTimestamp(),
    });
    markCreated();
  } catch {
    // Fallback in case the doc already existed from an earlier reload
    try {
      await updateDoc(ref, updatePayload);
      markCreated();
    } catch {
      // Presence heartbeat is best-effort and must never disrupt navigation
    }
  }
}

export function subscribeActivePresence(
  onUpdate: (records: ActivePresenceRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 100
): () => void {
  const q = query(
    collection(db, COLLECTION),
    orderBy('lastSeenAt', 'desc'),
    limit(maxDocs)
  );

  return onSnapshot(
    q,
    (snap) => {
      const rows: ActivePresenceRecord[] = snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const lastSeenAtMs = toMillis(raw.lastSeenAt) || Date.now();
        const startedAtMs = toMillis(raw.startedAt) || lastSeenAtMs;
        const countryCode = sanitizeCountryCode(raw.countryCode);
        const countryName = formatCountryLabel(
          countryCode,
          typeof raw.countryName === 'string' ? raw.countryName : '',
          'it'
        );
        const city = sanitizeShortText(raw.city, 56);
        const region = sanitizeShortText(raw.region, 56);
        const referrerHost = sanitizeShortText(raw.referrerHost, 120);
        const utmCampaign = sanitizeShortText(raw.utmCampaign, 80);
        const refCode = sanitizeShortText(raw.refCode, 32);
        const os = sanitizeShortText(raw.os, 32);
        const browser = sanitizeShortText(raw.browser, 32);
        const timezone = sanitizeShortText(raw.timezone, 64);

        return {
          sessionId: String(raw.sessionId ?? d.id),
          visitorId: String(raw.visitorId ?? ''),
          userId: String(raw.userId ?? 'guest'),
          displayName: String(raw.displayName ?? 'Visitatore'),
          isAuthenticated: Boolean(raw.isAuthenticated),
          section: (VALID_SECTIONS.has(raw.section as PresenceSection)
            ? raw.section
            : 'dashboard') as PresenceSection,
          deviceType: raw.deviceType === 'mobile' ? 'mobile' : 'desktop',
          language:
            raw.language === 'en' || raw.language === 'es' ? raw.language : 'it',
          countryCode,
          countryName,
          ...(city ? { city } : {}),
          ...(region ? { region } : {}),
          ...(typeof raw.sourceChannel === 'string'
            ? { sourceChannel: normalizeTrafficChannel(raw.sourceChannel) }
            : {}),
          ...(referrerHost ? { referrerHost } : {}),
          ...(utmCampaign ? { utmCampaign } : {}),
          ...(refCode ? { refCode } : {}),
          ...(os ? { os } : {}),
          ...(browser ? { browser } : {}),
          ...(timezone ? { timezone } : {}),
          startedAtMs,
          lastSeenAtMs,
        };
      });
      onUpdate(rows);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Filters raw presence records to people currently active within the freshness
 * window and deduplicates multiple tabs opened by the same authenticated user
 * or same visitorId (keeping the most recently active tab).
 */
export function selectCurrentlyActivePeople(
  records: ActivePresenceRecord[],
  nowMs: number = Date.now(),
  windowMs: number = PRESENCE_ACTIVE_WINDOW_MS
): ActivePresenceRecord[] {
  const fresh = records.filter(
    (r) => r.lastSeenAtMs > 0 && nowMs - r.lastSeenAtMs <= windowMs
  );

  const byPerson = new Map<string, ActivePresenceRecord>();
  for (const item of fresh) {
    const key =
      item.isAuthenticated && item.userId && item.userId !== 'guest'
        ? `uid:${item.userId}`
        : `vis:${item.visitorId || item.sessionId}`;
    const prev = byPerson.get(key);
    if (!prev || item.lastSeenAtMs > prev.lastSeenAtMs) {
      byPerson.set(key, item);
    }
  }

  return Array.from(byPerson.values()).sort(
    (a, b) => b.lastSeenAtMs - a.lastSeenAtMs
  );
}

export interface ActiveCountryBreakdownItem {
  countryCode: string;
  countryName: string;
  flag: string;
  count: number;
}

export function summarizeActiveCountries(
  activePeople: ActivePresenceRecord[],
  lang: AppLanguage = 'it'
): ActiveCountryBreakdownItem[] {
  const counts = new Map<string, { code: string; name: string; count: number }>();
  for (const person of activePeople) {
    const code = sanitizeCountryCode(person.countryCode);
    const label = formatCountryLabel(code, person.countryName, lang);
    const prev = counts.get(code);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(code, { code, name: label, count: 1 });
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map((entry) => ({
      countryCode: entry.code,
      countryName: entry.name,
      flag: countryCodeToFlag(entry.code),
      count: entry.count,
    }));
}

export interface ActiveSectionBreakdownItem {
  section: PresenceSection;
  count: number;
}

export function summarizeActiveSections(
  activePeople: ActivePresenceRecord[]
): ActiveSectionBreakdownItem[] {
  const counts = new Map<PresenceSection, number>();
  for (const person of activePeople) {
    counts.set(person.section, (counts.get(person.section) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([section, count]) => ({ section, count }))
    .sort((a, b) => b.count - a.count || a.section.localeCompare(b.section));
}

/**
 * Returns deduplicated visitors who were last seen outside the active window
 * but still within the recent-exit window (default: 15 minutes).
 */
export function selectRecentlyLeftPeople(
  records: ActivePresenceRecord[],
  nowMs: number = Date.now(),
  activeWindowMs: number = PRESENCE_ACTIVE_WINDOW_MS,
  recentWindowMs: number = PRESENCE_RECENT_WINDOW_MS
): ActivePresenceRecord[] {
  const activeKeys = new Set<string>();
  const getKey = (item: ActivePresenceRecord) =>
    item.isAuthenticated && item.userId && item.userId !== 'guest'
      ? `uid:${item.userId}`
      : `vis:${item.visitorId || item.sessionId}`;

  for (const item of records) {
    if (item.lastSeenAtMs > 0 && nowMs - item.lastSeenAtMs <= activeWindowMs) {
      activeKeys.add(getKey(item));
    }
  }

  const byPerson = new Map<string, ActivePresenceRecord>();
  for (const item of records) {
    const age = nowMs - item.lastSeenAtMs;
    if (item.lastSeenAtMs <= 0 || age <= activeWindowMs || age > recentWindowMs) {
      continue;
    }
    const key = getKey(item);
    if (activeKeys.has(key)) continue;
    const prev = byPerson.get(key);
    if (!prev || item.lastSeenAtMs > prev.lastSeenAtMs) {
      byPerson.set(key, item);
    }
  }

  return Array.from(byPerson.values()).sort(
    (a, b) => b.lastSeenAtMs - a.lastSeenAtMs
  );
}

export function formatPresenceAgo(lastSeenAtMs: number, nowMs: number, lang: AppLanguage): string {
  const diffSec = Math.max(0, Math.floor((nowMs - lastSeenAtMs) / 1000));
  if (diffSec < 10) {
    return lang === 'en' ? 'Active now' : lang === 'es' ? 'Activo ahora' : 'Attivo ora';
  }
  if (diffSec < 60) {
    return lang === 'en' ? `${diffSec}s ago` : lang === 'es' ? `hace ${diffSec}s` : `${diffSec}s fa`;
  }
  const mins = Math.floor(diffSec / 60);
  return lang === 'en' ? `${mins}m ago` : lang === 'es' ? `hace ${mins}m` : `${mins}m fa`;
}
