import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  createDefaultPuPrimeManualConfig,
  createDefaultPuPrimePaperState,
  sanitizePuPrimeManualConfig,
  type PuPrimeJournalTrade,
  type PuPrimeManualConfig,
  type PuPrimePaperPosition,
  type PuPrimePaperState,
  type PuPrimePendingConfirmation,
} from '../utils/puPrimeEngine';

export interface PuPrimePersistedBundle {
  config: PuPrimeManualConfig;
  paperState: PuPrimePaperState;
  updatedAtIso: string;
}

const LOCAL_STORAGE_PREFIX = 'apm_puprime_manual_setup_v1_';
const MAX_CONFIG_JSON_LEN = 22000;
const MAX_PAPER_JSON_LEN = 84000;

function getLocalStorageKey(uid?: string | null): string {
  const safeUid = (uid || 'local').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${LOCAL_STORAGE_PREFIX}${safeUid}`;
}

function sanitizePaperState(
  raw: Partial<PuPrimePaperState> | null | undefined,
  fallbackDeposit: number
): PuPrimePaperState {
  const base = createDefaultPuPrimePaperState(fallbackDeposit);
  if (!raw || typeof raw !== 'object') return base;

  const realizedBalance =
    typeof raw.realizedBalance === 'number' && Number.isFinite(raw.realizedBalance) && raw.realizedBalance >= 0
      ? Number(raw.realizedBalance.toFixed(2))
      : base.realizedBalance;

  const openPositions: PuPrimePaperPosition[] = Array.isArray(raw.openPositions)
    ? raw.openPositions.filter(
        (p): p is PuPrimePaperPosition =>
          Boolean(p) && typeof p === 'object' && typeof p.id === 'string' && typeof p.appSymbol === 'string'
      )
    : [];

  const journal: PuPrimeJournalTrade[] = Array.isArray(raw.journal)
    ? raw.journal
        .filter(
          (j): j is PuPrimeJournalTrade =>
            Boolean(j) && typeof j === 'object' && typeof j.id === 'string' && typeof j.appSymbol === 'string'
        )
        .slice(0, 150)
    : [];

  const pendingConfirmations: PuPrimePendingConfirmation[] = Array.isArray(raw.pendingConfirmations)
    ? raw.pendingConfirmations
        .filter(
          (c): c is PuPrimePendingConfirmation =>
            Boolean(c) && typeof c === 'object' && typeof c.id === 'string' && typeof c.appSymbol === 'string'
        )
        .slice(0, 20)
    : [];

  return {
    realizedBalance,
    openPositions,
    journal,
    pendingConfirmations,
  };
}

export function createDefaultPuPrimeBundle(): PuPrimePersistedBundle {
  const config = createDefaultPuPrimeManualConfig();
  return {
    config,
    paperState: createDefaultPuPrimePaperState(config.startingDeposit),
    updatedAtIso: new Date().toISOString(),
  };
}

export function loadLocalPuPrimeBundle(uid?: string | null): PuPrimePersistedBundle {
  try {
    if (typeof window === 'undefined') return createDefaultPuPrimeBundle();
    const raw = window.localStorage.getItem(getLocalStorageKey(uid));
    if (!raw) return createDefaultPuPrimeBundle();
    const parsed = JSON.parse(raw) as Partial<PuPrimePersistedBundle>;
    const config = sanitizePuPrimeManualConfig(parsed.config);
    const paperState = sanitizePaperState(parsed.paperState, config.startingDeposit);
    return {
      config,
      paperState,
      updatedAtIso:
        typeof parsed.updatedAtIso === 'string' && parsed.updatedAtIso
          ? parsed.updatedAtIso
          : new Date().toISOString(),
    };
  } catch {
    return createDefaultPuPrimeBundle();
  }
}

export function saveLocalPuPrimeBundle(
  bundle: PuPrimePersistedBundle,
  uid?: string | null
): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(getLocalStorageKey(uid), JSON.stringify(bundle));
  } catch {
    // Ignore localStorage quota errors
  }
}

function serializePaperStateBounded(state: PuPrimePaperState): string {
  let journalSlice = state.journal.slice(0, 120);
  let pendingSlice = state.pendingConfirmations.slice(0, 15);
  let json = JSON.stringify({
    ...state,
    journal: journalSlice,
    pendingConfirmations: pendingSlice,
  });

  while (json.length > MAX_PAPER_JSON_LEN && journalSlice.length > 5) {
    journalSlice = journalSlice.slice(0, Math.floor(journalSlice.length * 0.7));
    json = JSON.stringify({
      ...state,
      journal: journalSlice,
      pendingConfirmations: pendingSlice,
    });
  }

  if (json.length > MAX_PAPER_JSON_LEN) {
    pendingSlice = [];
    json = JSON.stringify({
      realizedBalance: state.realizedBalance,
      openPositions: state.openPositions.slice(0, 25),
      journal: journalSlice.slice(0, 20),
      pendingConfirmations: pendingSlice,
    });
  }

  return json;
}

export async function loadCloudPuPrimeBundle(
  uid: string
): Promise<PuPrimePersistedBundle | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== uid) {
    return null;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }

  const path = `users/${uid}/puprime_setup/default`;
  try {
    const ref = doc(db, 'users', uid, 'puprime_setup', 'default');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return null;
    }

    const data = snap.data();
    const rawConfig =
      typeof data.configJson === 'string'
        ? (JSON.parse(data.configJson) as Partial<PuPrimeManualConfig>)
        : undefined;
    const config = sanitizePuPrimeManualConfig(rawConfig);

    const rawPaper =
      typeof data.paperStateJson === 'string'
        ? (JSON.parse(data.paperStateJson) as Partial<PuPrimePaperState>)
        : undefined;
    const paperState = sanitizePaperState(rawPaper, config.startingDeposit);

    const bundle: PuPrimePersistedBundle = {
      config,
      paperState,
      updatedAtIso: new Date().toISOString(),
    };
    saveLocalPuPrimeBundle(bundle, uid);
    return bundle;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudPuPrimeBundle(
  uid: string,
  bundle: PuPrimePersistedBundle
): Promise<void> {
  saveLocalPuPrimeBundle(bundle, uid);

  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== uid) {
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const cleanConfig = sanitizePuPrimeManualConfig(bundle.config);
  const cleanPaper = sanitizePaperState(bundle.paperState, cleanConfig.startingDeposit);

  const configJson = JSON.stringify(cleanConfig).slice(0, MAX_CONFIG_JSON_LEN);
  const paperStateJson = serializePaperStateBounded(cleanPaper);

  const path = `users/${uid}/puprime_setup/default`;
  try {
    const ref = doc(db, 'users', uid, 'puprime_setup', 'default');
    await setDoc(ref, {
      id: 'default',
      uid,
      configJson,
      paperStateJson,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
