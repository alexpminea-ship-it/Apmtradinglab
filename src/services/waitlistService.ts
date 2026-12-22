import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type {
  AssetClass,
  ExperienceLevel,
  MarketCategory,
  WaitlistStatus,
  WaitlistSubscriberRecord,
} from '../types/trading';
import { buildCsvDocument, isOwnerAdmin } from '../utils/admin';
import { normalizeReferralCode } from '../utils/referral';
import { recordReferralConversion } from './referralService';

const LOCAL_WAITLIST_KEY = 'apm_waitlist_ticket_v1';

export interface JoinWaitlistInput {
  name: string;
  email: string;
  preferredMarket: MarketCategory;
  interestedCategories?: AssetClass[];
  experienceLevel: ExperienceLevel;
  notes?: string;
  referralCode?: string;
  referredByCode?: string;
}

function makeDocId(email: string, uniqueSuffix?: string): string {
  const clean = email.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const base = uniqueSuffix ? `wl_${clean}_${uniqueSuffix}` : `wl_${clean}`;
  return base.slice(0, 80);
}

function makeReferralCode(): string {
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `APM-${rand}`;
}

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

const VALID_ASSET_CLASSES = new Set<AssetClass>([
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
]);

function normalizeCategories(raw: unknown): AssetClass[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned = Array.from(
    new Set(
      raw.filter(
        (item): item is AssetClass =>
          typeof item === 'string' && VALID_ASSET_CLASSES.has(item as AssetClass)
      )
    )
  ).slice(0, 5);
  return cleaned.length > 0 ? cleaned : undefined;
}

function mapWaitlistSnapshot(
  id: string,
  data: Record<string, unknown>
): WaitlistSubscriberRecord {
  return {
    id,
    name: String(data.name ?? 'Utente'),
    email: String(data.email ?? '—'),
    preferredMarket: (data.preferredMarket as MarketCategory) ?? 'Tutti',
    interestedCategories: normalizeCategories(data.interestedCategories),
    experienceLevel: (data.experienceLevel as ExperienceLevel) ?? 'Principiante',
    queueNumber: Number(data.queueNumber ?? 1),
    referralCode: String(data.referralCode ?? ''),
    referredByCode: data.referredByCode ? String(data.referredByCode) : undefined,
    status: (data.status as WaitlistStatus) ?? 'in_attesa',
    notes: data.notes ? String(data.notes) : undefined,
    createdAtIso: toIsoString(data.createdAt),
    updatedAtIso: toIsoString(data.updatedAt),
  };
}

export function getLocalWaitlistTicket(): WaitlistSubscriberRecord | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_WAITLIST_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WaitlistSubscriberRecord;
  } catch {
    return null;
  }
}

export function saveLocalWaitlistTicket(record: WaitlistSubscriberRecord): void {
  try {
    window.localStorage.setItem(LOCAL_WAITLIST_KEY, JSON.stringify(record));
  } catch {
    // ignore local storage quota
  }
}

export async function fetchMyWaitlistPass(
  email: string
): Promise<WaitlistSubscriberRecord | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !auth.currentUser) return null;
  const deterministicId = makeDocId(cleanEmail);
  const path = `waitlist/${deterministicId}`;
  try {
    const snap = await getDoc(doc(db, 'waitlist', deterministicId));
    if (!snap.exists()) return null;
    const record = mapWaitlistSnapshot(
      snap.id,
      snap.data() as Record<string, unknown>
    );
    saveLocalWaitlistTicket(record);
    return record;
  } catch {
    // Doc may not exist or belong to another suffix; non-blocking check
    void path;
    return null;
  }
}

export async function joinWaitlist(
  input: JoinWaitlistInput
): Promise<WaitlistSubscriberRecord> {
  const cleanName = input.name.trim().slice(0, 80);
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 160);
  const isSignedInSameEmail =
    Boolean(auth.currentUser?.email) &&
    auth.currentUser?.email?.trim().toLowerCase() === cleanEmail;

  // If signed in with matching Google email and already enrolled, recover existing pass cleanly
  if (isSignedInSameEmail) {
    const existing = await fetchMyWaitlistPass(cleanEmail);
    if (existing) {
      return existing;
    }
  }

  const docId = isSignedInSameEmail
    ? makeDocId(cleanEmail)
    : makeDocId(cleanEmail, Math.random().toString(36).substring(2, 7));
  const path = `waitlist/${docId}`;
  const nowIso = new Date().toISOString();

  let queueNumber = 1;
  try {
    const countSnap = await getCountFromServer(collection(db, 'waitlist'));
    queueNumber = Math.max(1, countSnap.data().count + 1);
  } catch {
    queueNumber = 1;
  }

  const referralCode = makeReferralCode();
  const cleanReferredBy = normalizeReferralCode(input.referredByCode);
  const categories = normalizeCategories(input.interestedCategories);

  const payload: Record<string, unknown> = {
    id: docId,
    name: cleanName,
    email: cleanEmail,
    preferredMarket: input.preferredMarket,
    experienceLevel: input.experienceLevel,
    queueNumber,
    referralCode,
    status: 'in_attesa' as WaitlistStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanReferredBy && cleanReferredBy !== referralCode) {
    payload.referredByCode = cleanReferredBy;
  }

  if (categories && categories.length > 0) {
    payload.interestedCategories = categories;
  }

  if (input.notes && input.notes.trim()) {
    payload.notes = input.notes.trim().slice(0, 300);
  }

  try {
    await setDoc(doc(db, 'waitlist', docId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  if (cleanReferredBy && cleanReferredBy !== referralCode) {
    void recordReferralConversion({
      referrerCode: cleanReferredBy,
      inviteeLabel: cleanName,
      subjectKey: cleanEmail,
      channel: 'waitlist',
      ownCode: referralCode,
    });
  }

  const localRecord: WaitlistSubscriberRecord = {
    id: docId,
    name: cleanName,
    email: cleanEmail,
    preferredMarket: input.preferredMarket,
    interestedCategories: categories,
    experienceLevel: input.experienceLevel,
    queueNumber,
    referralCode,
    referredByCode: cleanReferredBy ?? undefined,
    status: 'in_attesa',
    notes: input.notes?.trim().slice(0, 300),
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  saveLocalWaitlistTicket(localRecord);
  return localRecord;
}

export async function fetchWaitlistSubscribers(
  limitCount = 120,
  allowViewerRead = false
): Promise<WaitlistSubscriberRecord[]> {
  const realOwner = isOwnerAdmin(auth.currentUser);
  if (!realOwner && !(allowViewerRead && auth.currentUser?.emailVerified)) {
    throw new Error('Unauthorized: only verified owner can access waitlist.');
  }

  const path = 'waitlist';
  try {
    const q = query(
      collection(db, 'waitlist'),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );
    const snap = await getDocs(q);

    return snap.docs.map((d) =>
      mapWaitlistSnapshot(d.id, d.data() as Record<string, unknown>)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function updateWaitlistStatus(
  id: string,
  newStatus: WaitlistStatus,
  notes?: string
): Promise<void> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized');
  }
  const path = `waitlist/${id}`;
  try {
    const patch: Record<string, unknown> = {
      status: newStatus,
      updatedAt: serverTimestamp(),
    };
    if (typeof notes === 'string') {
      patch.notes = notes.trim().slice(0, 300);
    }
    await updateDoc(doc(db, 'waitlist', id), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteWaitlistEntry(id: string): Promise<void> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized');
  }
  const path = `waitlist/${id}`;
  try {
    await deleteDoc(doc(db, 'waitlist', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function buildWaitlistCsv(subscribers: WaitlistSubscriberRecord[]): string {
  const headers = [
    'ID',
    'Posizione (#)',
    'Nome Completo',
    'Email',
    'Mercato Preferito',
    'Livello Esperienza',
    'Codice Invito',
    'Invitato Da',
    'Stato',
    'Note',
    'Data Iscrizione',
  ];

  const rows = subscribers.map((s) => [
    s.id,
    s.queueNumber,
    s.name,
    s.email,
    s.preferredMarket,
    s.experienceLevel,
    s.referralCode,
    s.referredByCode ?? '',
    s.status,
    s.notes ?? '',
    s.createdAtIso,
  ]);

  return buildCsvDocument(headers, rows);
}
