import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type {
  AppLanguage,
  AssetClass,
  ExperienceLevel,
  OwnerUserRecord,
  TrackableSection,
  TrackingEventRecord,
  TrackingEventType,
} from '../types/trading';
import { isOwnerAdmin } from '../utils/admin';
import {
  detectClientEnvironment,
  detectIsReturningVisitor,
  normalizeTrafficChannel,
  readOrCaptureEntryAttribution,
  sanitizeShortText,
} from '../utils/visitorTelemetry';
import {
  formatCountryLabel,
  resolveVisitorGeo,
  sanitizeCountryCode,
} from './visitorGeoService';

const VISITOR_KEY = 'apm_visitor_id_v1';
const SESSION_KEY = 'apm_session_id_v1';
const VISIT_LOGGED_KEY = 'apm_visit_logged_v1';
const SECTIONS_LOGGED_KEY = 'apm_sections_logged_v1';
const LOGIN_LOGGED_KEY = 'apm_login_logged_v1';
const REG_TRIGGERS_LOGGED_KEY = 'apm_reg_triggers_logged_v1';
const SESSION_RETURNING_KEY = 'apm_session_returning_v1';

function generateSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`.slice(0, 60);
}

export function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const fresh = generateSafeId('vis');
    window.localStorage.setItem(VISITOR_KEY, fresh);
    return fresh;
  } catch {
    return generateSafeId('vis');
  }
}

export function getOrCreateSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const fresh = generateSafeId('ses');
    window.sessionStorage.setItem(SESSION_KEY, fresh);
    return fresh;
  } catch {
    return generateSafeId('ses');
  }
}

function getSessionIsReturning(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const cached = window.sessionStorage.getItem(SESSION_RETURNING_KEY);
    if (cached === '1') return true;
    if (cached === '0') return false;
    const isReturning = detectIsReturningVisitor();
    window.sessionStorage.setItem(SESSION_RETURNING_KEY, isReturning ? '1' : '0');
    return isReturning;
  } catch {
    return detectIsReturningVisitor();
  }
}

function toIsoString(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date(0).toISOString();
}

export async function logTrackingEvent(input: {
  eventType: TrackingEventType;
  section: TrackableSection;
  detail?: string;
  language: AppLanguage;
}): Promise<void> {
  // Never inflate visitor analytics with the owner's own browsing sessions
  if (isOwnerAdmin(auth.currentUser)) {
    return;
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const eventId = generateSafeId('evt');
  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  const userId = auth.currentUser?.uid ?? 'guest';
  const detail = String(input.detail ?? '').trim().slice(0, 120);
  const env = detectClientEnvironment();
  const attribution = readOrCaptureEntryAttribution();
  const isReturning = getSessionIsReturning();
  const geo = await resolveVisitorGeo();
  const safeCountryCode = sanitizeCountryCode(geo.countryCode);
  const safeCountryName = formatCountryLabel(safeCountryCode, geo.countryName, 'it').slice(0, 56);
  const safeCity = sanitizeShortText(geo.city, 56);
  const safeRegion = sanitizeShortText(geo.region, 56);
  const safeReferrerHost = sanitizeShortText(attribution.referrerHost, 120) || 'direct';
  const safeUtmSource = sanitizeShortText(attribution.utmSource, 64);
  const safeUtmMedium = sanitizeShortText(attribution.utmMedium, 64);
  const safeUtmCampaign = sanitizeShortText(attribution.utmCampaign, 80);
  const safeRefCode = sanitizeShortText(attribution.refCode, 32);
  const safeLandingPath = sanitizeShortText(attribution.landingPath, 120) || '/';
  const safeOs = sanitizeShortText(env.os, 32);
  const safeBrowser = sanitizeShortText(env.browser, 32);
  const safeTimezone = sanitizeShortText(env.timezone, 64);

  const payload: Record<string, unknown> = {
    eventType: input.eventType,
    visitorId,
    sessionId,
    userId,
    section: input.section,
    detail,
    language: input.language,
    deviceType: env.deviceType,
    referrerHost: safeReferrerHost,
    countryCode: safeCountryCode,
    countryName: safeCountryName,
    sourceChannel: attribution.sourceChannel,
    landingPath: safeLandingPath,
    isReturning,
    createdAt: serverTimestamp(),
  };

  if (safeCity) payload.city = safeCity;
  if (safeRegion) payload.region = safeRegion;
  if (safeUtmSource) payload.utmSource = safeUtmSource;
  if (safeUtmMedium) payload.utmMedium = safeUtmMedium;
  if (safeUtmCampaign) payload.utmCampaign = safeUtmCampaign;
  if (safeRefCode) payload.refCode = safeRefCode;
  if (safeOs) payload.os = safeOs;
  if (safeBrowser) payload.browser = safeBrowser;
  if (safeTimezone) payload.timezone = safeTimezone;

  try {
    await setDoc(doc(db, 'tracking_events', eventId), payload);
  } catch {
    // Analytics writes are best-effort and must never interrupt visitors
  }
}

export function trackInitialVisitOnce(
  section: TrackableSection,
  language: AppLanguage
): void {
  try {
    if (window.sessionStorage.getItem(VISIT_LOGGED_KEY) === '1') {
      return;
    }
    window.sessionStorage.setItem(VISIT_LOGGED_KEY, '1');
    const seenSections = [section];
    window.sessionStorage.setItem(
      SECTIONS_LOGGED_KEY,
      JSON.stringify(seenSections)
    );
  } catch {
    // continue even if sessionStorage is unavailable
  }
  void logTrackingEvent({
    eventType: 'visit',
    section,
    detail: 'landing',
    language,
  });
}

export function trackSectionViewOnce(
  section: TrackableSection,
  language: AppLanguage
): void {
  try {
    const raw = window.sessionStorage.getItem(SECTIONS_LOGGED_KEY);
    const parsed: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (parsed.includes(section)) {
      return;
    }
    parsed.push(section);
    window.sessionStorage.setItem(SECTIONS_LOGGED_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
  void logTrackingEvent({
    eventType: 'section_view',
    section,
    detail: section,
    language,
  });
}

export function trackLoginOnce(
  uid: string,
  section: TrackableSection,
  language: AppLanguage
): void {
  try {
    if (window.sessionStorage.getItem(LOGIN_LOGGED_KEY) === uid) {
      return;
    }
    window.sessionStorage.setItem(LOGIN_LOGGED_KEY, uid);
  } catch {
    // ignore
  }
  void logTrackingEvent({
    eventType: 'user_login',
    section,
    detail: 'google_auth',
    language,
  });
}

export function trackRegistrationView(
  trigger: string,
  language: AppLanguage
): void {
  // Only count registration page opens for visitors who are not yet signed in
  if (auth.currentUser) {
    return;
  }
  const cleanTrigger = sanitizeShortText(trigger, 60) || 'direct_nav';
  try {
    const raw = window.sessionStorage.getItem(REG_TRIGGERS_LOGGED_KEY);
    const parsed: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    if (parsed.includes(cleanTrigger) || parsed.length >= 4) {
      return;
    }
    parsed.push(cleanTrigger);
    window.sessionStorage.setItem(REG_TRIGGERS_LOGGED_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
  void logTrackingEvent({
    eventType: 'registration_view',
    section: 'account',
    detail: cleanTrigger,
    language,
  });
}

export function trackRegistrationStarted(
  method: string,
  language: AppLanguage
): void {
  if (auth.currentUser) {
    return;
  }
  void logTrackingEvent({
    eventType: 'registration_started',
    section: 'account',
    detail: sanitizeShortText(method, 60) || 'google_signin',
    language,
  });
}

export function trackRegistrationAbandoned(
  reason: string,
  language: AppLanguage
): void {
  if (auth.currentUser) {
    return;
  }
  void logTrackingEvent({
    eventType: 'registration_abandoned',
    section: 'account',
    detail: sanitizeShortText(reason, 60) || 'popup_closed',
    language,
  });
}

export function trackPreLaunchMilestone(
  milestoneId: string,
  section: TrackableSection,
  language: AppLanguage
): void {
  const safe = sanitizeShortText(milestoneId, 48) || 'first_step';
  void logTrackingEvent({
    eventType: 'section_view',
    section,
    detail: `milestone:${safe}`,
    language,
  });
}

export function trackSignupPromptSkipped(
  milestoneId: string,
  section: TrackableSection,
  language: AppLanguage
): void {
  const safe = sanitizeShortText(milestoneId, 48) || 'prompt';
  void logTrackingEvent({
    eventType: 'section_view',
    section,
    detail: `signup_skipped:${safe}`,
    language,
  });
}

export function trackReferralShared(
  channel: string,
  section: TrackableSection,
  language: AppLanguage
): void {
  const safe = sanitizeShortText(channel, 40) || 'link';
  void logTrackingEvent({
    eventType: 'section_view',
    section,
    detail: `referral_shared:${safe}`,
    language,
  });
}

export function trackDwellHeartbeat(
  seconds: number,
  section: TrackableSection,
  language: AppLanguage
): void {
  const safeSecs = Math.min(7200, Math.max(5, Math.round(seconds)));
  void logTrackingEvent({
    eventType: 'section_view',
    section,
    detail: `dwell:${safeSecs}`,
    language,
  });
}

export function trackExitSection(
  section: TrackableSection,
  language: AppLanguage
): void {
  void logTrackingEvent({
    eventType: 'section_view',
    section,
    detail: `exit:${section}`,
    language,
  });
}

export async function fetchOwnerUsers(
  limitCount = 60,
  allowViewerRead = false
): Promise<OwnerUserRecord[]> {
  const realOwner = isOwnerAdmin(auth.currentUser);
  if (!realOwner && !(allowViewerRead && auth.currentUser?.emailVerified)) {
    throw new Error('Unauthorized owner request.');
  }
  const path = 'users';
  try {
    const q = query(
      collection(db, 'users'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    const records = await Promise.all(
      snap.docs.map(async (userDoc) => {
        const d = userDoc.data();
        let email = realOwner ? '—' : 'Protetto';
        let strategiesCount = 0;

        try {
          const countSnap = await getCountFromServer(
            collection(db, 'users', userDoc.id, 'strategies')
          );
          strategiesCount = countSnap.data().count;
          if (realOwner) {
            const contactSnap = await getDoc(
              doc(db, 'users', userDoc.id, 'private', 'contact')
            );
            if (contactSnap.exists()) {
              const contactData = contactSnap.data();
              if (typeof contactData.email === 'string') {
                email = contactData.email;
              }
            }
          }
        } catch {
          // ignore per-row fallback error
        }

        return {
          uid: userDoc.id,
          displayName: String(d.displayName ?? 'Utente'),
          email,
          experienceLevel: (d.experienceLevel as ExperienceLevel) ?? 'Principiante',
          preferredMarket: (d.preferredMarket as AssetClass) ?? 'Metalli',
          acceptedEducationalTerms: Boolean(d.acceptedEducationalTerms),
          strategiesCount,
          createdAtIso: toIsoString(d.createdAt),
          updatedAtIso: toIsoString(d.updatedAt),
        } satisfies OwnerUserRecord;
      })
    );
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function mapTrackingEventDoc(
  id: string,
  data: Record<string, unknown>
): TrackingEventRecord {
  const countryCode = data.countryCode ? sanitizeCountryCode(data.countryCode) : undefined;
  const countryName = data.countryName ? sanitizeShortText(data.countryName, 56) : undefined;
  const city = data.city ? sanitizeShortText(data.city, 56) : undefined;
  const region = data.region ? sanitizeShortText(data.region, 56) : undefined;
  const utmSource = data.utmSource ? sanitizeShortText(data.utmSource, 64) : undefined;
  const utmMedium = data.utmMedium ? sanitizeShortText(data.utmMedium, 64) : undefined;
  const utmCampaign = data.utmCampaign ? sanitizeShortText(data.utmCampaign, 80) : undefined;
  const refCode = data.refCode ? sanitizeShortText(data.refCode, 32) : undefined;
  const landingPath = data.landingPath ? sanitizeShortText(data.landingPath, 120) : undefined;
  const os = data.os ? sanitizeShortText(data.os, 32) : undefined;
  const browser = data.browser ? sanitizeShortText(data.browser, 32) : undefined;
  const timezone = data.timezone ? sanitizeShortText(data.timezone, 64) : undefined;

  return {
    id,
    eventType: (data.eventType as TrackingEventType) ?? 'visit',
    visitorId: String(data.visitorId ?? ''),
    sessionId: String(data.sessionId ?? ''),
    userId: String(data.userId ?? 'guest'),
    section: (data.section as TrackableSection) ?? 'analisi',
    detail: String(data.detail ?? ''),
    language: (data.language as AppLanguage) ?? 'it',
    deviceType: data.deviceType === 'mobile' ? 'mobile' : 'desktop',
    referrerHost: String(data.referrerHost ?? 'direct'),
    ...(countryCode ? { countryCode } : {}),
    ...(countryName ? { countryName } : {}),
    ...(city ? { city } : {}),
    ...(region ? { region } : {}),
    ...(typeof data.sourceChannel === 'string'
      ? { sourceChannel: normalizeTrafficChannel(data.sourceChannel) }
      : {}),
    ...(utmSource ? { utmSource } : {}),
    ...(utmMedium ? { utmMedium } : {}),
    ...(utmCampaign ? { utmCampaign } : {}),
    ...(refCode ? { refCode } : {}),
    ...(landingPath ? { landingPath } : {}),
    ...(os ? { os } : {}),
    ...(browser ? { browser } : {}),
    ...(timezone ? { timezone } : {}),
    ...(typeof data.isReturning === 'boolean' ? { isReturning: data.isReturning } : {}),
    createdAtIso: toIsoString(data.createdAt),
  } satisfies TrackingEventRecord;
}

export function subscribeRecentTrackingEvents(
  onUpdate: (events: TrackingEventRecord[]) => void,
  onError?: (err: Error) => void,
  maxDocs = 30
): () => void {
  const q = query(
    collection(db, 'tracking_events'),
    orderBy('createdAt', 'desc'),
    limit(Math.max(5, Math.min(80, maxDocs)))
  );

  return onSnapshot(
    q,
    (snap) => {
      const mapped = snap.docs.map((d) =>
        mapTrackingEventDoc(d.id, d.data() as Record<string, unknown>)
      );
      onUpdate(mapped);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function fetchOwnerTrackingEvents(
  limitCount = 400,
  allowViewerRead = false
): Promise<TrackingEventRecord[]> {
  const realOwner = isOwnerAdmin(auth.currentUser);
  if (!realOwner && !(allowViewerRead && auth.currentUser?.emailVerified)) {
    throw new Error('Unauthorized owner request.');
  }
  const path = 'tracking_events';
  try {
    const q = query(
      collection(db, 'tracking_events'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) =>
      mapTrackingEventDoc(d.id, d.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteOwnerTrackingEvent(eventId: string): Promise<void> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized owner request.');
  }
  const path = `tracking_events/${eventId}`;
  try {
    await deleteDoc(doc(db, 'tracking_events', eventId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
