import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import type {
  AssetClass,
  CommunityPostTopic,
  ExperienceLevel,
  JournalEntry,
  SocialChatMessage,
  SocialChatThread,
  SocialCommunityPost,
  SocialPostComment,
  SocialScoreTier,
  SocialTradePost,
  SocialTraderProfile,
  Timeframe,
  UserProfileData,
} from '../types/trading';
import { sanitizePhotoUrl } from '../utils/avatarImage';
import { computeDemoTradingScore, getScoreTier } from '../utils/socialScoring';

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

const VALID_EXPERIENCE: readonly ExperienceLevel[] = [
  'Principiante',
  'Intermedio',
  'Avanzato',
];

const VALID_TIERS: readonly SocialScoreTier[] = [
  'Novizio Demo',
  'Disciplinato',
  'Stratega',
  'Master Analista',
];

function toIsoString(ts: unknown): string {
  if (
    ts &&
    typeof ts === 'object' &&
    'toDate' in ts &&
    typeof (ts as { toDate: () => Date }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date().toISOString();
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = String(raw ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 96);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeMarket(val: unknown): AssetClass {
  return VALID_MARKETS.includes(val as AssetClass) ? (val as AssetClass) : 'Metalli';
}

function sanitizeTimeframe(val: unknown): Timeframe {
  return VALID_TIMEFRAMES.includes(val as Timeframe) ? (val as Timeframe) : '1H';
}

function sanitizeExperience(val: unknown): ExperienceLevel {
  return VALID_EXPERIENCE.includes(val as ExperienceLevel)
    ? (val as ExperienceLevel)
    : 'Principiante';
}

function sanitizeTier(val: unknown, scoreFallback: number): SocialScoreTier {
  return VALID_TIERS.includes(val as SocialScoreTier)
    ? (val as SocialScoreTier)
    : getScoreTier(scoreFallback);
}

function clampString(val: unknown, minLen: number, maxLen: number, fallback: string): string {
  const s = String(val ?? '').trim();
  if (s.length < minLen) return fallback;
  return s.slice(0, maxLen);
}

function mapSocialTrader(uid: string, d: Record<string, unknown>): SocialTraderProfile {
  const score = Math.max(0, Math.min(1000, Number(d.tradingScore) || 0));
  return {
    uid,
    displayName: clampString(d.displayName, 2, 60, 'Trader Demo'),
    experienceLevel: sanitizeExperience(d.experienceLevel),
    preferredMarket: sanitizeMarket(d.preferredMarket),
    bio: String(d.bio ?? '').slice(0, 220),
    photoUrl: sanitizePhotoUrl(d.photoUrl),
    demoCapitalEur: Math.max(10, Number(d.demoCapitalEur) || 1000),
    tradingScore: score,
    scoreTier: sanitizeTier(d.scoreTier, score),
    winRatePct: Math.max(0, Math.min(100, Number(d.winRatePct) || 0)),
    totalTrades: Math.max(0, Number(d.totalTrades) || 0),
    closedTrades: Math.max(0, Number(d.closedTrades) || 0),
    netPnlEur: Number(d.netPnlEur) || 0,
    roiPct: Number(d.roiPct) || 0,
    avgRR: Number(d.avgRR) || 0,
    disciplinePct: Math.max(0, Math.min(100, Number(d.disciplinePct) || 0)),
    isPublic: Boolean(d.isPublic),
    createdAtIso: toIsoString(d.createdAt),
    updatedAtIso: toIsoString(d.updatedAt),
  };
}

function mapSocialPost(id: string, d: Record<string, unknown>): SocialTradePost {
  const score = Math.max(0, Math.min(1000, Number(d.authorScore) || 0));
  const outcomeRaw = String(d.outcome ?? 'In corso');
  const outcome: SocialTradePost['outcome'] =
    outcomeRaw === 'Profitto' || outcomeRaw === 'Perdita' ? outcomeRaw : 'In corso';
  const emotionRaw = String(d.emotion ?? 'Disciplinato');
  const emotion: SocialTradePost['emotion'] =
    emotionRaw === 'Paziente' ||
    emotionRaw === 'Ansioso' ||
    emotionRaw === 'FOMO' ||
    emotionRaw === 'Avventato'
      ? emotionRaw
      : 'Disciplinato';

  return {
    id,
    authorUid: String(d.authorUid ?? ''),
    authorName: clampString(d.authorName, 2, 60, 'Trader Demo'),
    authorPhotoUrl: sanitizePhotoUrl(d.authorPhotoUrl),
    authorScore: score,
    authorTier: sanitizeTier(d.authorTier, score),
    sourceEntryId: String(d.sourceEntryId ?? ''),
    symbol: clampString(d.symbol, 2, 20, 'XAUUSD'),
    market: sanitizeMarket(d.market),
    timeframe: sanitizeTimeframe(d.timeframe),
    direction: d.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista',
    entryPrice: Math.max(0.00001, Number(d.entryPrice) || 1),
    exitPrice: Math.max(0, Number(d.exitPrice) || 0),
    stopLoss: Math.max(0, Number(d.stopLoss) || 0),
    takeProfit: Math.max(0, Number(d.takeProfit) || 0),
    sizeUnits: Math.max(0.001, Number(d.sizeUnits) || 0.01),
    pips: Number(d.pips) || 0,
    pnlEur: Number(d.pnlEur) || 0,
    rrAchieved: Number(d.rrAchieved) || 0,
    outcome,
    emotion,
    rationale: String(d.rationale ?? '').slice(0, 500),
    tradeDateIso: clampString(d.tradeDateIso, 8, 20, new Date().toISOString().slice(0, 10)),
    visibility: d.visibility === 'private' ? 'private' : 'public',
    createdAtIso: toIsoString(d.createdAt),
    updatedAtIso: toIsoString(d.updatedAt),
  };
}

export async function loadPublicSocialTraders(): Promise<SocialTraderProfile[]> {
  const path = 'social_traders';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) =>
      mapSocialTrader(docSnap.id, docSnap.data() as Record<string, unknown>)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMySocialTraderProfile(
  uid: string
): Promise<SocialTraderProfile | null> {
  const path = `social_traders/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'social_traders', uid));
    if (!snap.exists()) return null;
    return mapSocialTrader(snap.id, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncMySocialTraderProfile(params: {
  user: User;
  userProfile: UserProfileData | null;
  entries: JournalEntry[];
  demoCapitalEur: number;
  bio: string;
  isPublic: boolean;
}): Promise<SocialTraderProfile> {
  const { user, userProfile, entries, demoCapitalEur, bio, isPublic } = params;
  const uid = user.uid;
  const docRef = doc(db, 'social_traders', uid);
  const path = `social_traders/${uid}`;

  const safeCapital = Math.max(10, Math.min(10_000_000, Number(demoCapitalEur) || 1000));
  const stats = computeDemoTradingScore(entries, safeCapital);
  const displayName = clampString(
    userProfile?.displayName ?? user.displayName ?? 'Trader Demo',
    2,
    60,
    'Trader Demo'
  );
  const experienceLevel = sanitizeExperience(userProfile?.experienceLevel);
  const preferredMarket = sanitizeMarket(userProfile?.preferredMarket);
  const cleanBio = String(bio ?? '').trim().slice(0, 220);
  const cleanPhoto = sanitizePhotoUrl(userProfile?.photoUrl);

  const mutableFields = {
    displayName,
    experienceLevel,
    preferredMarket,
    bio: cleanBio,
    photoUrl: cleanPhoto,
    demoCapitalEur: Number(safeCapital.toFixed(2)),
    tradingScore: stats.tradingScore,
    scoreTier: stats.tier,
    winRatePct: stats.winRatePct,
    totalTrades: stats.totalTrades,
    closedTrades: stats.closedTrades,
    netPnlEur: stats.netPnlEur,
    roiPct: stats.roiPct,
    avgRR: stats.avgRR,
    disciplinePct: stats.disciplinePct,
    isPublic,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, mutableFields);
    } else {
      await setDoc(docRef, {
        uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    }
    const refreshed = await getDoc(docRef);
    if (refreshed.exists()) {
      return mapSocialTrader(refreshed.id, refreshed.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    uid,
    displayName,
    experienceLevel,
    preferredMarket,
    bio: cleanBio,
    photoUrl: cleanPhoto,
    demoCapitalEur: Number(safeCapital.toFixed(2)),
    tradingScore: stats.tradingScore,
    scoreTier: stats.tier,
    winRatePct: stats.winRatePct,
    totalTrades: stats.totalTrades,
    closedTrades: stats.closedTrades,
    netPnlEur: stats.netPnlEur,
    roiPct: stats.roiPct,
    avgRR: stats.avgRR,
    disciplinePct: stats.disciplinePct,
    isPublic,
    createdAtIso: new Date().toISOString(),
    updatedAtIso: new Date().toISOString(),
  };
}

export async function loadPublicSocialPosts(): Promise<SocialTradePost[]> {
  const path = 'social_posts';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSocialPost(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishDemoTradePost(params: {
  user: User;
  authorName: string;
  authorPhotoUrl?: string;
  entries: JournalEntry[];
  demoCapitalEur: number;
  entry: JournalEntry;
  rationale?: string;
}): Promise<SocialTradePost> {
  const { user, authorName, authorPhotoUrl, entries, demoCapitalEur, entry, rationale } = params;
  const stats = computeDemoTradingScore(entries, demoCapitalEur);
  const safeUidPrefix = sanitizeId(user.uid, 'usr').slice(0, 16);
  const safeEntryPart = sanitizeId(entry.id, `post_${Date.now()}`).slice(0, 80);
  const postId = `post_${safeUidPrefix}_${safeEntryPart}`.slice(0, 120);
  const docRef = doc(db, 'social_posts', postId);
  const path = `social_posts/${postId}`;

  const cleanAuthorName = clampString(authorName, 2, 60, 'Trader Demo');
  const cleanPhoto = sanitizePhotoUrl(authorPhotoUrl);
  const cleanRationale = String(rationale ?? entry.notes ?? '').trim().slice(0, 500);
  const safeEntryPrice = Math.max(0.00001, Number(entry.entryPrice) || 1);
  const safeSize = Math.max(0.001, Number(entry.sizeUnits) || 0.01);

  const updatablePayload = {
    authorName: cleanAuthorName,
    authorPhotoUrl: cleanPhoto,
    authorScore: stats.tradingScore,
    authorTier: stats.tier,
    exitPrice: Math.max(0, Number(entry.exitPrice) || 0),
    stopLoss: Math.max(0, Number(entry.stopLoss) || 0),
    takeProfit: Math.max(0, Number(entry.takeProfit) || 0),
    pips: Number(entry.pips) || 0,
    pnlEur: Number(entry.pnlEur) || 0,
    rrAchieved: Number(entry.rrAchieved) || 0,
    outcome: entry.outcome,
    emotion: entry.emotion,
    rationale: cleanRationale,
    visibility: 'public' as const,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      await updateDoc(docRef, updatablePayload);
    } else {
      await setDoc(docRef, {
        id: postId,
        authorUid: user.uid,
        sourceEntryId: String(entry.id).slice(0, 120),
        symbol: clampString(entry.symbol, 2, 20, 'XAUUSD'),
        market: sanitizeMarket(entry.market),
        timeframe: sanitizeTimeframe(entry.timeframe),
        direction: entry.direction === 'Ribassista' ? 'Ribassista' : 'Rialzista',
        entryPrice: safeEntryPrice,
        sizeUnits: safeSize,
        tradeDateIso: clampString(
          entry.dateIso,
          8,
          20,
          new Date().toISOString().slice(0, 10)
        ),
        ...updatablePayload,
        createdAt: serverTimestamp(),
      });
    }
    const refreshed = await getDoc(docRef);
    if (refreshed.exists()) {
      return mapSocialPost(refreshed.id, refreshed.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    id: postId,
    authorUid: user.uid,
    authorName: cleanAuthorName,
    authorPhotoUrl: cleanPhoto,
    authorScore: stats.tradingScore,
    authorTier: stats.tier,
    sourceEntryId: entry.id,
    symbol: entry.symbol,
    market: entry.market,
    timeframe: entry.timeframe,
    direction: entry.direction,
    entryPrice: safeEntryPrice,
    exitPrice: Math.max(0, Number(entry.exitPrice) || 0),
    stopLoss: Math.max(0, Number(entry.stopLoss) || 0),
    takeProfit: Math.max(0, Number(entry.takeProfit) || 0),
    sizeUnits: safeSize,
    pips: Number(entry.pips) || 0,
    pnlEur: Number(entry.pnlEur) || 0,
    rrAchieved: Number(entry.rrAchieved) || 0,
    outcome: entry.outcome,
    emotion: entry.emotion,
    rationale: cleanRationale,
    tradeDateIso: entry.dateIso,
    visibility: 'public',
    createdAtIso: new Date().toISOString(),
    updatedAtIso: new Date().toISOString(),
  };
}

export async function deleteSocialTradePost(postId: string): Promise<void> {
  const path = `social_posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'social_posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface SocialFollowSummary {
  followingUids: Set<string>;
  followersCountMap: Record<string, number>;
  followingCountMap: Record<string, number>;
}

export async function loadActiveSocialFollows(): Promise<SocialFollowSummary> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return {
      followingUids: new Set(),
      followersCountMap: {},
      followingCountMap: {},
    };
  }
  const path = 'social_follows';
  try {
    const q = query(
      collection(db, path),
      where('isActive', '==', true),
      limit(500)
    );
    const snap = await getDocs(q);
    const followingUids = new Set<string>();
    const followersCountMap: Record<string, number> = {};
    const followingCountMap: Record<string, number> = {};

    for (const d of snap.docs) {
      const data = d.data();
      const fUid = String(data.followerUid ?? '');
      const tUid = String(data.targetUid ?? '');
      if (!fUid || !tUid) continue;
      followersCountMap[tUid] = (followersCountMap[tUid] ?? 0) + 1;
      followingCountMap[fUid] = (followingCountMap[fUid] ?? 0) + 1;
      if (fUid === currentUser.uid) {
        followingUids.add(tUid);
      }
    }

    return {
      followingUids,
      followersCountMap,
      followingCountMap,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFollowTrader(
  followerUid: string,
  targetUid: string,
  currentlyFollowing: boolean
): Promise<boolean> {
  if (!followerUid || !targetUid || followerUid === targetUid) {
    throw new Error('Invalid follow target.');
  }
  const followId = `${followerUid}_${targetUid}`;
  const path = `social_follows/${followId}`;
  try {
    const ref = doc(db, 'social_follows', followId);
    if (currentlyFollowing) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      id: followId,
      followerUid,
      targetUid,
      isActive: true,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const VALID_TOPICS: readonly CommunityPostTopic[] = [
  'Analisi',
  'Idea Demo',
  'Psicologia',
  'Domanda',
];

function sanitizeTopic(val: unknown): CommunityPostTopic {
  return VALID_TOPICS.includes(val as CommunityPostTopic)
    ? (val as CommunityPostTopic)
    : 'Analisi';
}

function mapCommunityPost(id: string, d: Record<string, unknown>): SocialCommunityPost {
  const score = Math.max(0, Math.min(1000, Number(d.authorScore) || 0));
  return {
    id,
    authorUid: String(d.authorUid ?? ''),
    authorName: clampString(d.authorName, 2, 60, 'Trader Demo'),
    authorPhotoUrl: sanitizePhotoUrl(d.authorPhotoUrl),
    authorScore: score,
    authorTier: sanitizeTier(d.authorTier, score),
    topic: sanitizeTopic(d.topic),
    symbolTag: String(d.symbolTag ?? '').slice(0, 20),
    content: String(d.content ?? '').slice(0, 600),
    visibility: 'public',
    createdAtIso: toIsoString(d.createdAt),
    updatedAtIso: toIsoString(d.updatedAt),
  };
}

function mapSocialComment(id: string, d: Record<string, unknown>): SocialPostComment {
  return {
    id,
    parentType: d.parentType === 'community' ? 'community' : 'trade',
    parentId: String(d.parentId ?? ''),
    authorUid: String(d.authorUid ?? ''),
    authorName: clampString(d.authorName, 2, 60, 'Trader Demo'),
    authorPhotoUrl: sanitizePhotoUrl(d.authorPhotoUrl),
    authorScore: Math.max(0, Math.min(1000, Number(d.authorScore) || 0)),
    text: String(d.text ?? '').slice(0, 360),
    visibility: 'public',
    createdAtIso: toIsoString(d.createdAt),
  };
}

export async function loadCommunityPosts(): Promise<SocialCommunityPost[]> {
  const path = 'social_community_posts';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(80)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommunityPost(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCommunityPost(params: {
  user: User;
  authorName: string;
  authorPhotoUrl?: string;
  entries: JournalEntry[];
  demoCapitalEur: number;
  topic: CommunityPostTopic;
  symbolTag: string;
  content: string;
}): Promise<SocialCommunityPost> {
  const { user, authorName, authorPhotoUrl, entries, demoCapitalEur, topic, symbolTag, content } = params;
  const cleanContent = content.trim().slice(0, 600);
  if (cleanContent.length < 2) {
    throw new Error('Scrivi almeno 2 caratteri per pubblicare un post.');
  }

  const stats = computeDemoTradingScore(entries, demoCapitalEur);
  const safeUidPart = sanitizeId(user.uid, 'usr').slice(0, 14);
  const postId = `comm_${safeUidPart}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `social_community_posts/${postId}`;

  const cleanName = clampString(authorName, 2, 60, 'Trader Demo');
  const cleanPhoto = sanitizePhotoUrl(authorPhotoUrl);
  const cleanTag = symbolTag.trim().toUpperCase().slice(0, 20);
  const cleanTopic = sanitizeTopic(topic);

  try {
    await setDoc(doc(db, 'social_community_posts', postId), {
      id: postId,
      authorUid: user.uid,
      authorName: cleanName,
      authorPhotoUrl: cleanPhoto,
      authorScore: stats.tradingScore,
      authorTier: stats.tier,
      topic: cleanTopic,
      symbolTag: cleanTag,
      content: cleanContent,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const saved = await getDoc(doc(db, 'social_community_posts', postId));
    if (saved.exists()) {
      return mapCommunityPost(saved.id, saved.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: postId,
    authorUid: user.uid,
    authorName: cleanName,
    authorPhotoUrl: cleanPhoto,
    authorScore: stats.tradingScore,
    authorTier: stats.tier,
    topic: cleanTopic,
    symbolTag: cleanTag,
    content: cleanContent,
    visibility: 'public',
    createdAtIso: new Date().toISOString(),
    updatedAtIso: new Date().toISOString(),
  };
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const path = `social_community_posts/${postId}`;
  try {
    await deleteDoc(doc(db, 'social_community_posts', postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadSocialComments(): Promise<SocialPostComment[]> {
  const path = 'social_comments';
  try {
    const q = query(
      collection(db, path),
      where('visibility', '==', 'public'),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapSocialComment(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSocialComment(params: {
  user: User;
  authorName: string;
  authorPhotoUrl?: string;
  authorScore: number;
  parentType: 'trade' | 'community';
  parentId: string;
  text: string;
}): Promise<SocialPostComment> {
  const { user, authorName, authorPhotoUrl, authorScore, parentType, parentId, text } = params;
  const cleanText = text.trim().slice(0, 360);
  if (cleanText.length < 1) {
    throw new Error('Il commento non può essere vuoto.');
  }
  const safeParentId = sanitizeId(parentId, 'post');
  const commentId = `cmt_${sanitizeId(user.uid, 'u').slice(0, 12)}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `social_comments/${commentId}`;
  const cleanName = clampString(authorName, 2, 60, 'Trader Demo');
  const cleanPhoto = sanitizePhotoUrl(authorPhotoUrl);
  const safeScore = Math.max(0, Math.min(1000, Math.round(authorScore)));

  try {
    await setDoc(doc(db, 'social_comments', commentId), {
      id: commentId,
      parentType,
      parentId: safeParentId,
      authorUid: user.uid,
      authorName: cleanName,
      authorPhotoUrl: cleanPhoto,
      authorScore: safeScore,
      text: cleanText,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
    const saved = await getDoc(doc(db, 'social_comments', commentId));
    if (saved.exists()) {
      return mapSocialComment(saved.id, saved.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: commentId,
    parentType,
    parentId: safeParentId,
    authorUid: user.uid,
    authorName: cleanName,
    authorPhotoUrl: cleanPhoto,
    authorScore: safeScore,
    text: cleanText,
    visibility: 'public',
    createdAtIso: new Date().toISOString(),
  };
}

export async function deleteSocialComment(commentId: string): Promise<void> {
  const path = `social_comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'social_comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================================
// REAL-TIME 1-ON-1 PRIVATE CHAT (Firestore + onSnapshot)
// =========================================================================

export function buildDirectChatId(uid1: string, uid2: string): string {
  const [a, b] = [sanitizeId(uid1, 'u1'), sanitizeId(uid2, 'u2')].sort();
  return `${a}_${b}`;
}

export function getSortedParticipants(uid1: string, uid2: string): [string, string] {
  const [a, b] = [sanitizeId(uid1, 'u1'), sanitizeId(uid2, 'u2')].sort();
  return [a, b];
}

function mapChatThread(id: string, d: Record<string, unknown>): SocialChatThread {
  const uidA = String(d.participantAUid ?? '');
  const uidB = String(d.participantBUid ?? '');
  return {
    id,
    participants: [uidA, uidB],
    participantAUid: uidA,
    participantBUid: uidB,
    participantAName: clampString(d.participantAName, 2, 60, 'Trader Demo'),
    participantBName: clampString(d.participantBName, 2, 60, 'Trader Demo'),
    participantAPhoto: sanitizePhotoUrl(d.participantAPhoto),
    participantBPhoto: sanitizePhotoUrl(d.participantBPhoto),
    lastMessageText: String(d.lastMessageText ?? '').slice(0, 240),
    lastSenderUid: String(d.lastSenderUid ?? ''),
    lastMessageAtIso: String(d.lastMessageAtIso ?? toIsoString(d.updatedAt)),
    createdAtIso: toIsoString(d.createdAt),
    updatedAtIso: toIsoString(d.updatedAt),
  };
}

function mapChatMessage(id: string, d: Record<string, unknown>): SocialChatMessage {
  const rawParts = Array.isArray(d.participants) ? d.participants : [];
  return {
    id,
    chatId: String(d.chatId ?? ''),
    participants: [String(rawParts[0] ?? ''), String(rawParts[1] ?? '')],
    senderUid: String(d.senderUid ?? ''),
    senderName: clampString(d.senderName, 2, 60, 'Trader Demo'),
    text: String(d.text ?? '').slice(0, 1000),
    createdAtIso: toIsoString(d.createdAt),
  };
}

export function subscribeMyChatThreads(
  uid: string,
  onUpdate: (threads: SocialChatThread[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'social_chats'),
    where('participants', 'array-contains', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const threads = snap.docs
        .map((d) => mapChatThread(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.lastMessageAtIso.localeCompare(a.lastMessageAtIso));
      onUpdate(threads);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function ensureDirectChatThread(params: {
  myUid: string;
  myName: string;
  myPhotoUrl?: string;
  targetUid: string;
  targetName: string;
  targetPhotoUrl?: string;
}): Promise<SocialChatThread> {
  const { myUid, myName, myPhotoUrl, targetUid, targetName, targetPhotoUrl } = params;
  if (!myUid || !targetUid || myUid === targetUid) {
    throw new Error('Seleziona un altro utente valido per avviare una chat privata.');
  }
  const [uidA, uidB] = getSortedParticipants(myUid, targetUid);
  const chatId = `${uidA}_${uidB}`;
  const isMyA = uidA === sanitizeId(myUid, 'u1');

  const nameA = clampString(isMyA ? myName : targetName, 2, 60, 'Trader Demo');
  const nameB = clampString(isMyA ? targetName : myName, 2, 60, 'Trader Demo');
  const photoA = sanitizePhotoUrl(isMyA ? myPhotoUrl : targetPhotoUrl);
  const photoB = sanitizePhotoUrl(isMyA ? targetPhotoUrl : myPhotoUrl);

  const chatRef = doc(db, 'social_chats', chatId);
  const path = `social_chats/${chatId}`;
  const nowIso = new Date().toISOString();

  try {
    const existing = await getDoc(chatRef);
    if (existing.exists()) {
      await updateDoc(chatRef, {
        participantAName: nameA,
        participantBName: nameB,
        participantAPhoto: photoA,
        participantBPhoto: photoB,
        updatedAt: serverTimestamp(),
      });
      const updated = await getDoc(chatRef);
      if (updated.exists()) {
        return mapChatThread(updated.id, updated.data() as Record<string, unknown>);
      }
    } else {
      await setDoc(chatRef, {
        id: chatId,
        participants: [uidA, uidB],
        participantAUid: uidA,
        participantBUid: uidB,
        participantAName: nameA,
        participantBName: nameB,
        participantAPhoto: photoA,
        participantBPhoto: photoB,
        lastMessageText: '',
        lastSenderUid: '',
        lastMessageAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created = await getDoc(chatRef);
      if (created.exists()) {
        return mapChatThread(created.id, created.data() as Record<string, unknown>);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    id: chatId,
    participants: [uidA, uidB],
    participantAUid: uidA,
    participantBUid: uidB,
    participantAName: nameA,
    participantBName: nameB,
    participantAPhoto: photoA,
    participantBPhoto: photoB,
    lastMessageText: '',
    lastSenderUid: '',
    lastMessageAtIso: nowIso,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}

export function subscribeChatMessages(
  chatId: string,
  uid: string,
  onUpdate: (messages: SocialChatMessage[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'social_chats', chatId, 'messages'),
    where('participants', 'array-contains', uid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs
        .map((d) => mapChatMessage(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.createdAtIso.localeCompare(b.createdAtIso));
      onUpdate(msgs);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function sendDirectChatMessage(params: {
  chatId: string;
  participants: [string, string];
  senderUid: string;
  senderName: string;
  text: string;
}): Promise<SocialChatMessage> {
  const { chatId, participants, senderUid, senderName, text } = params;
  const cleanText = text.trim().slice(0, 1000);
  if (!cleanText) {
    throw new Error('Scrivi un messaggio prima di inviare.');
  }

  const sorted = getSortedParticipants(participants[0], participants[1]);
  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const msgPath = `social_chats/${chatId}/messages/${msgId}`;
  const cleanSenderName = clampString(senderName, 2, 60, 'Trader Demo');
  const nowIso = new Date().toISOString();

  try {
    await setDoc(doc(db, 'social_chats', chatId, 'messages', msgId), {
      id: msgId,
      chatId,
      participants: sorted,
      senderUid,
      senderName: cleanSenderName,
      text: cleanText,
      createdAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'social_chats', chatId), {
      lastMessageText: cleanText.slice(0, 240),
      lastSenderUid: senderUid,
      lastMessageAtIso: nowIso,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }

  return {
    id: msgId,
    chatId,
    participants: sorted,
    senderUid,
    senderName: cleanSenderName,
    text: cleanText,
    createdAtIso: nowIso,
  };
}

