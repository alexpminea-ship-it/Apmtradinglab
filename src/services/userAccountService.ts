import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  AccountMode,
  AssetClass,
  ExperienceLevel,
  JournalEntry,
  SavedStrategy,
  Timeframe,
  TradingAccount,
  UserProfileData,
} from '../types/trading';
import { sanitizePhotoUrl } from '../utils/avatarImage';

const VALID_MARKETS: readonly AssetClass[] = [
  'Forex',
  'Metalli',
  'Materie Prime',
  'Crypto',
  'Azioni',
];

const VALID_TIMEFRAMES: readonly Timeframe[] = [
  '5m',
  '15m',
  '30m',
  '1H',
  '4H',
  'Daily',
  '1W',
];

const VALID_EXPERIENCE_LEVELS: readonly ExperienceLevel[] = [
  'Principiante',
  'Intermedio',
  'Avanzato',
];

function clampText(value: string, min: number, max: number, fallback: string): string {
  const trimmed = String(value ?? '').trim();
  if (trimmed.length < min) return fallback;
  return trimmed.slice(0, max);
}

function sanitizeMarket(value: unknown): AssetClass {
  return VALID_MARKETS.includes(value as AssetClass)
    ? (value as AssetClass)
    : 'Metalli';
}

function sanitizeTimeframe(value: unknown): Timeframe {
  return VALID_TIMEFRAMES.includes(value as Timeframe)
    ? (value as Timeframe)
    : '1H';
}

function sanitizeExperience(value: unknown): ExperienceLevel {
  return VALID_EXPERIENCE_LEVELS.includes(value as ExperienceLevel)
    ? (value as ExperienceLevel)
    : 'Principiante';
}

function sanitizeDocId(rawId: string, fallback: string): string {
  const cleaned = String(rawId ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : fallback;
}

export async function fetchUserProfile(
  user: User
): Promise<UserProfileData | null> {
  const profilePath = `users/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) {
      return null;
    }
    const data = snap.data();

    let email = user.email ?? undefined;
    try {
      const contactSnap = await getDoc(
        doc(db, 'users', user.uid, 'private', 'contact')
      );
      if (contactSnap.exists()) {
        const contactData = contactSnap.data();
        if (typeof contactData.email === 'string') {
          email = contactData.email;
        }
      }
    } catch {
      // keep fallback auth email if private doc doesn't exist yet
    }

    return {
      uid: user.uid,
      displayName: String(data.displayName ?? user.displayName ?? 'Utente'),
      experienceLevel: sanitizeExperience(data.experienceLevel),
      preferredMarket: sanitizeMarket(data.preferredMarket),
      acceptedEducationalTerms: Boolean(data.acceptedEducationalTerms),
      email,
      photoUrl: sanitizePhotoUrl(data.photoUrl),
      bio: typeof data.bio === 'string' ? data.bio.slice(0, 220) : '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }
}

export async function registerUserProfile(
  user: User,
  input: {
    displayName: string;
    experienceLevel: ExperienceLevel;
    preferredMarket: AssetClass;
    acceptedEducationalTerms: boolean;
    photoUrl?: string;
    bio?: string;
  }
): Promise<UserProfileData> {
  const profilePath = `users/${user.uid}`;
  const cleanName = clampText(input.displayName, 2, 60, 'Studente APM');
  const safeExperience = sanitizeExperience(input.experienceLevel);
  const safeMarket = sanitizeMarket(input.preferredMarket);
  const safePhoto =
    typeof input.photoUrl === 'string' ? sanitizePhotoUrl(input.photoUrl) : undefined;
  const safeBio =
    typeof input.bio === 'string' ? input.bio.trim().slice(0, 220) : undefined;
  const safeEmail = clampText(
    user.email ?? 'utente@apmmarketlab.local',
    5,
    160,
    'utente@apmmarketlab.local'
  );

  let op: OperationType = OperationType.WRITE;
  try {
    const existingProfile = await getDoc(doc(db, 'users', user.uid));
    let resolvedPhoto = safePhoto ?? '';
    let resolvedBio = safeBio ?? '';

    if (existingProfile.exists()) {
      const existingData = existingProfile.data();
      if (safePhoto === undefined) {
        resolvedPhoto = sanitizePhotoUrl(existingData.photoUrl);
      }
      if (safeBio === undefined) {
        resolvedBio = typeof existingData.bio === 'string' ? existingData.bio.slice(0, 220) : '';
      }
      op = OperationType.UPDATE;
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: cleanName,
        experienceLevel: safeExperience,
        preferredMarket: safeMarket,
        acceptedEducationalTerms: true,
        photoUrl: resolvedPhoto,
        bio: resolvedBio,
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', user.uid), {
        uid: user.uid,
        displayName: cleanName,
        experienceLevel: safeExperience,
        preferredMarket: safeMarket,
        acceptedEducationalTerms: true,
        photoUrl: resolvedPhoto,
        bio: resolvedBio,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', user.uid, 'private', 'contact'), {
        uid: user.uid,
        email: safeEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    }

    // Keep social_traders card synchronized if already created
    try {
      const socialRef = doc(db, 'social_traders', user.uid);
      const socialSnap = await getDoc(socialRef);
      if (socialSnap.exists()) {
        await updateDoc(socialRef, {
          displayName: cleanName,
          experienceLevel: safeExperience,
          preferredMarket: safeMarket,
          photoUrl: resolvedPhoto,
          bio: resolvedBio || String(socialSnap.data().bio ?? ''),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking sync if social trader doc doesn't exist yet
    }

    return {
      uid: user.uid,
      displayName: cleanName,
      experienceLevel: safeExperience,
      preferredMarket: safeMarket,
      acceptedEducationalTerms: true,
      email: safeEmail,
      photoUrl: resolvedPhoto,
      bio: resolvedBio,
    };
  } catch (error) {
    handleFirestoreError(error, op, profilePath);
  }
}

export async function loadCloudStrategies(uid: string): Promise<SavedStrategy[]> {
  const path = `users/${uid}/strategies`;
  try {
    const q = query(
      collection(db, 'users', uid, 'strategies'),
      where('uid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        market: sanitizeMarket(data.market),
        timeframe: sanitizeTimeframe(data.timeframe),
        entryRule: String(data.entryRule ?? ''),
        confirmationFilter: String(data.confirmationFilter ?? ''),
        invalidationRule: String(data.invalidationRule ?? ''),
        targetRule: String(data.targetRule ?? ''),
        riskPerTradePct: Number(data.riskPerTradePct ?? 1.5),
        maxDailyTrades: Number(data.maxDailyTrades ?? 2),
        psychologyNote: String(data.psychologyNote ?? ''),
        createdAt: String(data.createdDateLabel ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudStrategy(
  uid: string,
  strategy: SavedStrategy
): Promise<void> {
  const safeId = sanitizeDocId(strategy.id, 'strat_1');
  const path = `users/${uid}/strategies/${safeId}`;
  const docRef = doc(db, 'users', uid, 'strategies', safeId);

  const updatableFields = {
    name: clampText(strategy.name, 2, 80, 'Strategia'),
    market: sanitizeMarket(strategy.market),
    timeframe: sanitizeTimeframe(strategy.timeframe),
    entryRule: clampText(strategy.entryRule, 3, 400, 'Regola ingresso'),
    confirmationFilter: clampText(strategy.confirmationFilter, 0, 400, ''),
    invalidationRule: clampText(
      strategy.invalidationRule,
      3,
      400,
      'Regola invalidazione'
    ),
    targetRule: clampText(strategy.targetRule, 0, 400, ''),
    riskPerTradePct: Math.min(
      25,
      Math.max(0.1, Number(strategy.riskPerTradePct) || 1)
    ),
    maxDailyTrades: Math.min(
      20,
      Math.max(1, Math.round(Number(strategy.maxDailyTrades) || 2))
    ),
    psychologyNote: clampText(strategy.psychologyNote, 0, 400, ''),
    updatedAt: serverTimestamp(),
  };

  let op: OperationType = OperationType.WRITE;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      op = OperationType.UPDATE;
      await updateDoc(docRef, updatableFields);
    } else {
      op = OperationType.CREATE;
      await setDoc(docRef, {
        uid,
        ...updatableFields,
        createdDateLabel: clampText(strategy.createdAt, 8, 20, '2026-12-11'),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

export async function deleteCloudStrategy(
  uid: string,
  strategyId: string
): Promise<void> {
  const safeId = sanitizeDocId(strategyId, 'strat_1');
  const path = `users/${uid}/strategies/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'strategies', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudChecklist(
  uid: string
): Promise<Record<string, boolean> | null> {
  const path = `users/${uid}/preferences/checklist`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'preferences', 'checklist'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      'chk-1': Boolean(d.chk1),
      'chk-2': Boolean(d.chk2),
      'chk-3': Boolean(d.chk3),
      'chk-4': Boolean(d.chk4),
      'chk-5': Boolean(d.chk5),
      'chk-6': Boolean(d.chk6),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudChecklist(
  uid: string,
  state: Record<string, boolean>
): Promise<void> {
  const path = `users/${uid}/preferences/checklist`;
  let op: OperationType = OperationType.WRITE;
  try {
    const payload = {
      uid,
      chk1: Boolean(state['chk-1']),
      chk2: Boolean(state['chk-2']),
      chk3: Boolean(state['chk-3']),
      chk4: Boolean(state['chk-4']),
      chk5: Boolean(state['chk-5']),
      chk6: Boolean(state['chk-6']),
      updatedAt: serverTimestamp(),
    };
    const existingSnap = await getDoc(
      doc(db, 'users', uid, 'preferences', 'checklist')
    );
    if (existingSnap.exists()) {
      op = OperationType.UPDATE;
      await updateDoc(doc(db, 'users', uid, 'preferences', 'checklist'), {
        chk1: payload.chk1,
        chk2: payload.chk2,
        chk3: payload.chk3,
        chk4: payload.chk4,
        chk5: payload.chk5,
        chk6: payload.chk6,
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(doc(db, 'users', uid, 'preferences', 'checklist'), payload);
    }
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

export async function loadCloudJournalEntries(
  uid: string
): Promise<JournalEntry[]> {
  const path = `users/${uid}/journal`;
  try {
    const q = query(
      collection(db, 'users', uid, 'journal'),
      where('uid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        symbol: String(data.symbol ?? 'XAUUSD'),
        market: sanitizeMarket(data.market),
        timeframe: sanitizeTimeframe(data.timeframe),
        direction: data.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista',
        entryPrice: Number(data.entryPrice ?? 0),
        exitPrice: Number(data.exitPrice ?? 0),
        stopLoss: Number(data.stopLoss ?? 0),
        takeProfit: Number(data.takeProfit ?? 0),
        sizeUnits: Number(data.sizeUnits ?? 0.1),
        pips: Number(data.pips ?? 0),
        pnlEur: Number(data.pnlEur ?? 0),
        rrAchieved: Number(data.rrAchieved ?? 0),
        outcome:
          data.outcome === 'Profitto' ||
          data.outcome === 'Perdita' ||
          data.outcome === 'In corso'
            ? data.outcome
            : 'In corso',
        emotion: (data.emotion as JournalEntry['emotion']) ?? 'Disciplinato',
        notes: String(data.notes ?? ''),
        dateIso: String(data.dateIso ?? new Date().toISOString().slice(0, 10)),
        accountId:
          typeof data.accountId === 'string' && data.accountId.trim().length > 0
            ? data.accountId.trim()
            : undefined,
        accountMode:
          data.accountMode === 'DEMO' || data.accountMode === 'LIVE'
            ? (data.accountMode as AccountMode)
            : undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudJournalEntry(
  uid: string,
  entry: JournalEntry
): Promise<void> {
  const safeId = sanitizeDocId(entry.id, 'entry_1');
  const path = `users/${uid}/journal/${safeId}`;
  const docRef = doc(db, 'users', uid, 'journal', safeId);
  const safeOutcome =
    entry.outcome === 'Profitto' ||
    entry.outcome === 'Perdita' ||
    entry.outcome === 'In corso'
      ? entry.outcome
      : 'In corso';
  const safeEmotion =
    entry.emotion === 'Disciplinato' ||
    entry.emotion === 'Paziente' ||
    entry.emotion === 'Ansioso' ||
    entry.emotion === 'FOMO' ||
    entry.emotion === 'Avventato'
      ? entry.emotion
      : 'Disciplinato';
  const baseFields: Record<string, unknown> = {
    symbol: clampText(entry.symbol, 2, 20, 'XAUUSD'),
    market: sanitizeMarket(entry.market),
    timeframe: sanitizeTimeframe(entry.timeframe),
    direction: entry.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista',
    entryPrice: Math.max(0, Number(entry.entryPrice) || 0),
    exitPrice: Math.max(0, Number(entry.exitPrice) || 0),
    stopLoss: Math.max(0, Number(entry.stopLoss) || 0),
    takeProfit: Math.max(0, Number(entry.takeProfit) || 0),
    sizeUnits: Math.max(0.001, Number(entry.sizeUnits) || 0.01),
    pips: Number(entry.pips) || 0,
    pnlEur: Number(entry.pnlEur) || 0,
    rrAchieved: Number(entry.rrAchieved) || 0,
    outcome: safeOutcome,
    emotion: safeEmotion,
    notes: clampText(entry.notes, 0, 500, ''),
    dateIso: clampText(entry.dateIso, 8, 20, new Date().toISOString().slice(0, 10)),
    updatedAt: serverTimestamp(),
  };

  if (entry.accountId && entry.accountId.trim().length > 0) {
    baseFields.accountId = sanitizeDocId(entry.accountId, 'acc_demo_axi');
  }
  if (entry.accountMode === 'DEMO' || entry.accountMode === 'LIVE') {
    baseFields.accountMode = entry.accountMode;
  }

  let op: OperationType = OperationType.WRITE;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      op = OperationType.UPDATE;
      await updateDoc(docRef, baseFields);
    } else {
      op = OperationType.CREATE;
      await setDoc(docRef, {
        uid,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

export async function deleteCloudJournalEntry(
  uid: string,
  entryId: string
): Promise<void> {
  const safeId = sanitizeDocId(entryId, 'entry_1');
  const path = `users/${uid}/journal/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'journal', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudTradingAccounts(
  uid: string
): Promise<TradingAccount[]> {
  const path = `users/${uid}/accounts`;
  try {
    const q = query(
      collection(db, 'users', uid, 'accounts'),
      where('uid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? 'Conto Trading').slice(0, 60),
        broker: String(data.broker ?? 'FP Trading').slice(0, 40),
        mode: data.mode === 'LIVE' ? 'LIVE' : 'DEMO',
        startingBalanceEur: Math.max(1, Number(data.startingBalanceEur) || 500),
        monthlyTargetPct: Math.min(200, Math.max(0.5, Number(data.monthlyTargetPct) || 6)),
        maxDailyDrawdownPct: Math.min(50, Math.max(0.5, Number(data.maxDailyDrawdownPct) || 2)),
        maxTotalDrawdownPct: Math.min(80, Math.max(1, Number(data.maxTotalDrawdownPct) || 8)),
        currency: data.currency === 'USD' ? 'USD' : 'EUR',
        notes: typeof data.notes === 'string' ? data.notes.slice(0, 240) : '',
        createdAtIso: String(data.createdAtIso ?? new Date().toISOString()),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudTradingAccount(
  uid: string,
  account: TradingAccount
): Promise<void> {
  const safeId = sanitizeDocId(account.id, 'acc_1');
  const path = `users/${uid}/accounts/${safeId}`;
  const docRef = doc(db, 'users', uid, 'accounts', safeId);

  const updatableFields = {
    name: clampText(account.name, 2, 60, 'Conto Trading'),
    broker: clampText(account.broker, 1, 40, 'FP Trading'),
    mode: account.mode === 'LIVE' ? 'LIVE' : 'DEMO',
    startingBalanceEur: Math.min(100_000_000, Math.max(1, Number(account.startingBalanceEur) || 500)),
    monthlyTargetPct: Math.min(200, Math.max(0.5, Number(account.monthlyTargetPct) || 6)),
    maxDailyDrawdownPct: Math.min(50, Math.max(0.5, Number(account.maxDailyDrawdownPct) || 2)),
    maxTotalDrawdownPct: Math.min(80, Math.max(1, Number(account.maxTotalDrawdownPct) || 8)),
    currency: account.currency === 'USD' ? 'USD' : 'EUR',
    notes: clampText(account.notes ?? '', 0, 240, ''),
    createdAtIso: clampText(account.createdAtIso, 8, 40, new Date().toISOString()),
    updatedAt: serverTimestamp(),
  };

  let op: OperationType = OperationType.WRITE;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      op = OperationType.UPDATE;
      await updateDoc(docRef, updatableFields);
    } else {
      op = OperationType.CREATE;
      await setDoc(docRef, {
        uid,
        ...updatableFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, op, path);
  }
}

export async function deleteCloudTradingAccount(
  uid: string,
  accountId: string
): Promise<void> {
  const safeId = sanitizeDocId(accountId, 'acc_1');
  const path = `users/${uid}/accounts/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'accounts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
