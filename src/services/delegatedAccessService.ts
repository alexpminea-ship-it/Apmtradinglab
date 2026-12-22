import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { DelegatedViewerRecord } from '../types/trading';
import {
  OWNER_ADMIN_EMAIL,
  PREAUTHORIZED_DELEGATED_VIEWERS,
  encodeDelegatedEmailId,
  isOwnerAdmin,
  isPreauthorizedDelegatedEmail,
  normalizeDelegateEmail,
} from '../utils/admin';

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

function mapDelegateDoc(
  id: string,
  data: Record<string, unknown>
): DelegatedViewerRecord {
  return {
    id,
    email: String(data.email ?? '').toLowerCase(),
    label: String(data.label ?? ''),
    active: Boolean(data.active),
    addedBy: String(data.addedBy ?? OWNER_ADMIN_EMAIL),
    createdAtIso: toIsoString(data.createdAt),
    updatedAtIso: toIsoString(data.updatedAt),
  };
}

/**
 * Checks whether the currently authenticated, email-verified non-owner user
 * has an active read-only full-access delegation entry.
 */
export async function checkCurrentUserIsDelegatedViewer(
  user: User | null | undefined
): Promise<boolean> {
  if (!user || !user.emailVerified || !user.email) {
    return false;
  }
  if (isOwnerAdmin(user)) {
    return false;
  }
  const normalized = normalizeDelegateEmail(user.email);
  if (!normalized) {
    return false;
  }
  const delegateId = encodeDelegatedEmailId(normalized);
  if (delegateId.length < 1 || delegateId.length > 128) {
    return false;
  }
  try {
    const snap = await getDoc(doc(db, 'delegated_viewers', delegateId));
    if (!snap.exists()) {
      return isPreauthorizedDelegatedEmail(normalized);
    }
    const data = snap.data();
    return (
      data?.active === true &&
      typeof data?.email === 'string' &&
      data.email.trim().toLowerCase() === normalized
    );
  } catch {
    // Fallback strictly to pre-authorized email if Firestore read is unavailable
    return isPreauthorizedDelegatedEmail(normalized);
  }
}

export async function listDelegatedViewers(
  limitCount = 100
): Promise<DelegatedViewerRecord[]> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized owner request.');
  }
  const path = 'delegated_viewers';
  try {
    const q = query(
      collection(db, 'delegated_viewers'),
      orderBy('createdAt', 'desc'),
      limit(Math.min(100, Math.max(1, limitCount)))
    );
    const snap = await getDocs(q);
    const docs = snap.docs.map((d) =>
      mapDelegateDoc(d.id, d.data() as Record<string, unknown>)
    );
    const existingIds = new Set(docs.map((d) => d.id));
    const defaults: DelegatedViewerRecord[] = [];
    for (const entry of PREAUTHORIZED_DELEGATED_VIEWERS) {
      const id = encodeDelegatedEmailId(entry.email);
      if (!existingIds.has(id)) {
        const nowIso = new Date().toISOString();
        defaults.push({
          id,
          email: entry.email,
          label: entry.label,
          active: true,
          addedBy: OWNER_ADMIN_EMAIL,
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        });
      }
    }
    return [...docs, ...defaults];
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addDelegatedViewer(
  rawEmail: string,
  rawLabel = ''
): Promise<DelegatedViewerRecord> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized owner request.');
  }
  const email = normalizeDelegateEmail(rawEmail);
  if (!email) {
    throw new Error('Inserisci un indirizzo email valido.');
  }
  if (email === OWNER_ADMIN_EMAIL) {
    throw new Error("L'email dell'Owner ha già accesso completo.");
  }
  const delegateId = encodeDelegatedEmailId(email);
  if (delegateId.length > 128) {
    throw new Error('Email troppo lunga per la lista accessi.');
  }
  const label = rawLabel.trim().slice(0, 60);
  const path = `delegated_viewers/${delegateId}`;
  const ownerEmail = auth.currentUser!.email!.trim().toLowerCase();

  try {
    const existing = await getDoc(doc(db, 'delegated_viewers', delegateId));
    if (existing.exists()) {
      await updateDoc(doc(db, 'delegated_viewers', delegateId), {
        label,
        active: true,
        updatedAt: serverTimestamp(),
      });
      const existingData = existing.data() as Record<string, unknown>;
      return {
        id: delegateId,
        email,
        label,
        active: true,
        addedBy: String(existingData.addedBy ?? ownerEmail),
        createdAtIso: toIsoString(existingData.createdAt),
        updatedAtIso: new Date().toISOString(),
      };
    }

    await setDoc(doc(db, 'delegated_viewers', delegateId), {
      id: delegateId,
      email,
      label,
      active: true,
      addedBy: ownerEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const nowIso = new Date().toISOString();
    return {
      id: delegateId,
      email,
      label,
      active: true,
      addedBy: ownerEmail,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setDelegatedViewerActive(
  delegateId: string,
  active: boolean
): Promise<void> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized owner request.');
  }
  const path = `delegated_viewers/${delegateId}`;
  const docRef = doc(db, 'delegated_viewers', delegateId);
  const ownerEmail = auth.currentUser!.email!.trim().toLowerCase();
  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      const preauth = PREAUTHORIZED_DELEGATED_VIEWERS.find(
        (entry) => encodeDelegatedEmailId(entry.email) === delegateId
      );
      if (!preauth) {
        throw new Error('Voce accesso non trovata.');
      }
      await setDoc(docRef, {
        id: delegateId,
        email: preauth.email,
        label: preauth.label,
        active: Boolean(active),
        addedBy: ownerEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await updateDoc(docRef, {
      active: Boolean(active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Deletes custom delegated entries or persists `active: false` for
 * pre-authorized entries so they stay revoked instead of reverting to default.
 * Returns `'deleted'` if removed from Firestore, `'disabled'` if kept paused.
 */
export async function removeDelegatedViewer(
  delegateId: string
): Promise<'deleted' | 'disabled'> {
  if (!isOwnerAdmin(auth.currentUser)) {
    throw new Error('Unauthorized owner request.');
  }
  const path = `delegated_viewers/${delegateId}`;
  const preauth = PREAUTHORIZED_DELEGATED_VIEWERS.find(
    (entry) => encodeDelegatedEmailId(entry.email) === delegateId
  );
  try {
    if (preauth) {
      await setDelegatedViewerActive(delegateId, false);
      return 'disabled';
    }
    await deleteDoc(doc(db, 'delegated_viewers', delegateId));
    return 'deleted';
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
