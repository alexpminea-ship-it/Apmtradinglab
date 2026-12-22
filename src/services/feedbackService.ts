import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type { AppLanguage } from '../types/trading';
import { getOrCreateVisitorId } from './trackingService';

export type FeedbackCategory =
  | 'idea'
  | 'nuova_funzione'
  | 'miglioramento'
  | 'bug'
  | 'altro';

export type FeedbackStatus = 'nuovo' | 'letto' | 'pianificato';

export interface SiteFeedbackRecord {
  id: string;
  visitorId: string;
  userId: string;
  authorName: string;
  rating: number;
  category: FeedbackCategory;
  section: string;
  message: string;
  language: AppLanguage;
  status: FeedbackStatus;
  isPublic?: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface PublicReviewRecord {
  id: string;
  authorName: string;
  rating: number;
  category: FeedbackCategory;
  message: string;
  language: AppLanguage;
  approved: boolean;
  createdAtIso: string;
}

export interface PublicFeedbackStatsRecord {
  id: string;
  totalCount: number;
  averageRating: number;
  dist1: number;
  dist2: number;
  dist3: number;
  dist4: number;
  dist5: number;
  updatedAtIso: string;
}

export interface SubmitSiteFeedbackInput {
  authorName?: string;
  rating: number;
  category: FeedbackCategory;
  section: string;
  message: string;
  language: AppLanguage;
}

export interface FeedbackSummaryStats {
  total: number;
  averageRating: number;
  newCount: number;
  plannedCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

const VALID_CATEGORIES = new Set<FeedbackCategory>([
  'idea',
  'nuova_funzione',
  'miglioramento',
  'bug',
  'altro',
]);

const VALID_STATUSES = new Set<FeedbackStatus>(['nuovo', 'letto', 'pianificato']);

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as { toDate: () => Date }).toDate === 'function'
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

export function sanitizeFeedbackPayload(input: SubmitSiteFeedbackInput): {
  authorName: string;
  rating: number;
  category: FeedbackCategory;
  section: string;
  message: string;
  language: AppLanguage;
} {
  const rawRating = Math.round(Number(input.rating));
  const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, rawRating)) : 5;

  const cleanAuthor = (input.authorName ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 60);
  const defaultAuthor =
    input.language === 'en' ? 'Visitor' : input.language === 'es' ? 'Visitante' : 'Visitatore';
  const authorName = cleanAuthor.length >= 2 ? cleanAuthor : defaultAuthor;

  const category: FeedbackCategory = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'idea';

  const cleanSection = (input.section || 'dashboard')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 32);
  const section = cleanSection.length >= 2 ? cleanSection : 'dashboard';

  const message = (input.message ?? '').trim().slice(0, 800);
  const language: AppLanguage =
    input.language === 'en' || input.language === 'es' ? input.language : 'it';

  return {
    authorName,
    rating,
    category,
    section,
    message,
    language,
  };
}

export function computeFeedbackSummary(
  items: ReadonlyArray<Pick<SiteFeedbackRecord, 'rating' | 'status'>>
): FeedbackSummaryStats {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let sum = 0;
  let newCount = 0;
  let plannedCount = 0;

  for (const item of items) {
    const r = Math.min(5, Math.max(1, Math.round(item.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[r] += 1;
    sum += r;
    if (item.status === 'nuovo') newCount += 1;
    if (item.status === 'pianificato') plannedCount += 1;
  }

  const total = items.length;
  const averageRating = total > 0 ? Number((sum / total).toFixed(1)) : 0;

  return {
    total,
    averageRating,
    newCount,
    plannedCount,
    distribution,
  };
}

export function getFeedbackCategoryLabel(
  category: FeedbackCategory,
  lang: AppLanguage
): string {
  const map: Record<FeedbackCategory, { it: string; en: string; es: string }> = {
    idea: { it: 'Idea costruttiva', en: 'Constructive idea', es: 'Idea constructiva' },
    nuova_funzione: { it: 'Nuova funzione', en: 'New feature', es: 'Nueva función' },
    miglioramento: { it: 'Miglioramento', en: 'Improvement', es: 'Mejora' },
    bug: { it: 'Segnalazione bug', en: 'Bug report', es: 'Reportar bug' },
    altro: { it: 'Altro', en: 'Other', es: 'Otro' },
  };
  return map[category]?.[lang] ?? map.idea.it;
}

export function buildPublicReviewPayload(
  item: Pick<SiteFeedbackRecord, 'id' | 'authorName' | 'rating' | 'category' | 'message' | 'language'>
): {
  id: string;
  authorName: string;
  rating: number;
  category: FeedbackCategory;
  message: string;
  language: AppLanguage;
  approved: true;
} {
  const cleanAuthor = (item.authorName ?? '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const authorName = cleanAuthor.length >= 2 ? cleanAuthor : 'Visitatore';
  const rawRating = Math.round(Number(item.rating));
  const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, rawRating)) : 5;
  const category: FeedbackCategory = VALID_CATEGORIES.has(item.category) ? item.category : 'idea';
  const trimmedMsg = (item.message ?? '').trim();
  const message =
    trimmedMsg.length > 400 ? `${trimmedMsg.slice(0, 397).trimEnd()}...` : trimmedMsg;
  const language: AppLanguage =
    item.language === 'en' || item.language === 'es' ? item.language : 'it';

  return {
    id: item.id,
    authorName,
    rating,
    category,
    message,
    language,
    approved: true,
  };
}

export function buildPublicFeedbackStatsPayload(
  items: ReadonlyArray<Pick<SiteFeedbackRecord, 'rating' | 'status'>>
): Omit<PublicFeedbackStatsRecord, 'updatedAtIso'> {
  const summary = computeFeedbackSummary(items);
  return {
    id: 'feedback',
    totalCount: summary.total,
    averageRating: summary.averageRating,
    dist1: summary.distribution[1],
    dist2: summary.distribution[2],
    dist3: summary.distribution[3],
    dist4: summary.distribution[4],
    dist5: summary.distribution[5],
  };
}

export function resolvePublicRatingDisplay(
  stats: PublicFeedbackStatsRecord | null,
  reviews: ReadonlyArray<Pick<PublicReviewRecord, 'rating'>>
): {
  totalCount: number;
  averageRating: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
} {
  if (stats && stats.totalCount > 0) {
    return {
      totalCount: stats.totalCount,
      averageRating: Number(stats.averageRating.toFixed(1)),
      distribution: {
        1: Math.max(0, stats.dist1),
        2: Math.max(0, stats.dist2),
        3: Math.max(0, stats.dist3),
        4: Math.max(0, stats.dist4),
        5: Math.max(0, stats.dist5),
      },
    };
  }
  const fallback = computeFeedbackSummary(
    reviews.map((r) => ({ rating: r.rating, status: 'letto' as FeedbackStatus }))
  );
  return {
    totalCount: fallback.total,
    averageRating: fallback.averageRating,
    distribution: fallback.distribution,
  };
}

export async function submitSiteFeedback(
  input: SubmitSiteFeedbackInput
): Promise<SiteFeedbackRecord> {
  const sanitized = sanitizeFeedbackPayload(input);
  if (sanitized.message.length < 5) {
    throw new Error(
      sanitized.language === 'en'
        ? 'Please write at least 5 characters so we can understand your idea.'
        : sanitized.language === 'es'
          ? 'Escribe al menos 5 caracteres para entender tu sugerencia.'
          : 'Scrivi almeno 5 caratteri così possiamo capire bene la tua idea.'
    );
  }

  const rand = Math.random().toString(36).slice(2, 8);
  const id = `fb_${Date.now().toString(36)}_${rand}`;
  const visitorId = getOrCreateVisitorId();
  const userId = auth.currentUser?.uid ?? 'guest';

  try {
    await setDoc(doc(db, 'site_feedback', id), {
      id,
      visitorId,
      userId,
      authorName: sanitized.authorName,
      rating: sanitized.rating,
      category: sanitized.category,
      section: sanitized.section,
      message: sanitized.message,
      language: sanitized.language,
      status: 'nuovo',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `site_feedback/${id}`);
  }

  const nowIso = new Date().toISOString();
  return {
    id,
    visitorId,
    userId,
    authorName: sanitized.authorName,
    rating: sanitized.rating,
    category: sanitized.category,
    section: sanitized.section,
    message: sanitized.message,
    language: sanitized.language,
    status: 'nuovo',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export async function fetchOwnerSiteFeedback(
  maxItems = 150
): Promise<SiteFeedbackRecord[]> {
  try {
    const q = query(
      collection(db, 'site_feedback'),
      orderBy('createdAt', 'desc'),
      limit(Math.max(1, Math.min(300, maxItems)))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawCat = String(data.category ?? 'idea') as FeedbackCategory;
      const rawStatus = String(data.status ?? 'nuovo') as FeedbackStatus;
      return {
        id: String(data.id ?? d.id),
        visitorId: String(data.visitorId ?? ''),
        userId: String(data.userId ?? 'guest'),
        authorName: String(data.authorName ?? 'Visitatore'),
        rating: Number(data.rating ?? 5),
        category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'idea',
        section: String(data.section ?? 'dashboard'),
        message: String(data.message ?? ''),
        language:
          data.language === 'en' || data.language === 'es' ? data.language : 'it',
        status: VALID_STATUSES.has(rawStatus) ? rawStatus : 'nuovo',
        isPublic: Boolean(data.isPublic),
        createdAtIso: toIsoString(data.createdAt),
        updatedAtIso: toIsoString(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'site_feedback');
  }
}

export async function updateSiteFeedbackStatus(
  id: string,
  status: FeedbackStatus
): Promise<void> {
  if (!VALID_STATUSES.has(status)) return;
  try {
    await updateDoc(doc(db, 'site_feedback', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `site_feedback/${id}`);
  }
}

export async function setSiteFeedbackPublic(
  item: SiteFeedbackRecord,
  isPublic: boolean
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'site_feedback', item.id), {
      isPublic,
      updatedAt: serverTimestamp(),
    });
    const publicRef = doc(db, 'public_reviews', item.id);
    if (isPublic) {
      const payload = buildPublicReviewPayload(item);
      batch.set(publicRef, {
        ...payload,
        createdAt: item.createdAtIso ? new Date(item.createdAtIso) : serverTimestamp(),
      });
    } else {
      batch.delete(publicRef);
    }
    await batch.commit();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('apm:public-reviews-updated'));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `public_reviews/${item.id}`);
  }
}

export async function syncPublicFeedbackStats(
  items: ReadonlyArray<Pick<SiteFeedbackRecord, 'rating' | 'status'>>
): Promise<PublicFeedbackStatsRecord> {
  const payload = buildPublicFeedbackStatsPayload(items);
  try {
    await setDoc(doc(db, 'public_stats', 'feedback'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('apm:public-reviews-updated'));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'public_stats/feedback');
  }
  return {
    ...payload,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function fetchPublicReviews(maxItems = 12): Promise<PublicReviewRecord[]> {
  try {
    const safeLimit = Math.max(1, Math.min(50, maxItems));
    const q = query(
      collection(db, 'public_reviews'),
      where('approved', '==', true),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    const rows: PublicReviewRecord[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawCat = String(data.category ?? 'idea') as FeedbackCategory;
      const language: AppLanguage =
        data.language === 'en' || data.language === 'es' ? data.language : 'it';
      return {
        id: String(data.id ?? d.id),
        authorName: String(data.authorName ?? 'Visitatore'),
        rating: Math.min(5, Math.max(1, Math.round(Number(data.rating ?? 5)))),
        category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'idea',
        message: String(data.message ?? ''),
        language,
        approved: Boolean(data.approved),
        createdAtIso: toIsoString(data.createdAt),
      };
    });
    return rows.sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso));
  } catch {
    return [];
  }
}

export async function fetchPublicFeedbackStats(): Promise<PublicFeedbackStatsRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'public_stats', 'feedback'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: String(data.id ?? 'feedback'),
      totalCount: Math.max(0, Math.round(Number(data.totalCount ?? 0))),
      averageRating: Math.min(5, Math.max(0, Number(data.averageRating ?? 0))),
      dist1: Math.max(0, Math.round(Number(data.dist1 ?? 0))),
      dist2: Math.max(0, Math.round(Number(data.dist2 ?? 0))),
      dist3: Math.max(0, Math.round(Number(data.dist3 ?? 0))),
      dist4: Math.max(0, Math.round(Number(data.dist4 ?? 0))),
      dist5: Math.max(0, Math.round(Number(data.dist5 ?? 0))),
      updatedAtIso: toIsoString(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export function subscribePublicReviews(
  onUpdate: (reviews: PublicReviewRecord[]) => void,
  maxItems = 12
): Unsubscribe {
  const safeLimit = Math.max(1, Math.min(50, maxItems));
  const q = query(
    collection(db, 'public_reviews'),
    where('approved', '==', true),
    limit(safeLimit)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows: PublicReviewRecord[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        const rawCat = String(data.category ?? 'idea') as FeedbackCategory;
        const language: AppLanguage =
          data.language === 'en' || data.language === 'es' ? data.language : 'it';
        return {
          id: String(data.id ?? d.id),
          authorName: String(data.authorName ?? 'Visitatore'),
          rating: Math.min(5, Math.max(1, Math.round(Number(data.rating ?? 5)))),
          category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'idea',
          message: String(data.message ?? ''),
          language,
          approved: Boolean(data.approved),
          createdAtIso: toIsoString(data.createdAt),
        };
      });
      onUpdate(
        rows.sort((a, b) => Date.parse(b.createdAtIso) - Date.parse(a.createdAtIso))
      );
    },
    () => {
      // Keep last known reviews on transient listener error
    }
  );
}

export function subscribePublicFeedbackStats(
  onUpdate: (stats: PublicFeedbackStatsRecord | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'public_stats', 'feedback'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onUpdate({
        id: String(data.id ?? 'feedback'),
        totalCount: Math.max(0, Math.round(Number(data.totalCount ?? 0))),
        averageRating: Math.min(5, Math.max(0, Number(data.averageRating ?? 0))),
        dist1: Math.max(0, Math.round(Number(data.dist1 ?? 0))),
        dist2: Math.max(0, Math.round(Number(data.dist2 ?? 0))),
        dist3: Math.max(0, Math.round(Number(data.dist3 ?? 0))),
        dist4: Math.max(0, Math.round(Number(data.dist4 ?? 0))),
        dist5: Math.max(0, Math.round(Number(data.dist5 ?? 0))),
        updatedAtIso: toIsoString(data.updatedAt),
      });
    },
    () => {
      // Keep last known stats on transient listener error
    }
  );
}

export async function deleteSiteFeedback(id: string, isPublic = false): Promise<void> {
  try {
    if (isPublic) {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'site_feedback', id));
      batch.delete(doc(db, 'public_reviews', id));
      await batch.commit();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('apm:public-reviews-updated'));
      }
      return;
    }
    await deleteDoc(doc(db, 'site_feedback', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `site_feedback/${id}`);
  }
}
