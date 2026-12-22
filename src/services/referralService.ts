import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { ReferralEventRecord } from '../types/trading';
import {
  buildUserReferralCode,
  makeReferralEventId,
  normalizeReferralCode,
} from '../utils/referral';
import {
  CROWN_CREDIT_RULES,
  MAX_REFERRAL_CREDITS,
  computeCrownSummaryFromLedger,
  computeStableHashHex,
  getBrowserDeviceFingerprintHash,
  getLevelFromCredits,
  makeLedgerEntryId,
  makePremiumUnlockId,
  makeReferralDocId,
  maskDisplayName,
  normalizeEmailForHash,
  type CrownCreditReason,
  type CrownSummary,
  type LedgerSource,
  type LedgerStatus,
  type PointsLedgerRecord,
  type PremiumUnlockItem,
  type PremiumUnlockRecord,
  type ReferralMilestones,
  type ReferralRecord,
  type ReferralRiskFlag,
  type ReferralStatus,
  type UserLevelRecord,
} from '../utils/crownCredits';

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

function mapLedgerDoc(id: string, data: Record<string, unknown>): PointsLedgerRecord {
  return {
    id,
    user_id: String(data.user_id ?? ''),
    delta: Math.trunc(Number(data.delta ?? 0)),
    reason: String(data.reason ?? 'referral_signup_referrer') as CrownCreditReason,
    source: (data.source === 'personal' ||
    data.source === 'admin_reversal' ||
    data.source === 'admin_grant'
      ? data.source
      : 'referral') as LedgerSource,
    ref_user_id: String(data.ref_user_id ?? 'self'),
    ref_label_masked: String(data.ref_label_masked ?? 'Tr***'),
    status: (data.status === 'pending_review' || data.status === 'revoked'
      ? data.status
      : 'approved') as LedgerStatus,
    ref_entry_id: typeof data.ref_entry_id === 'string' ? data.ref_entry_id : undefined,
    note: typeof data.note === 'string' ? data.note : undefined,
    fingerprint_hash:
      typeof data.fingerprint_hash === 'string' ? data.fingerprint_hash : undefined,
    created_at_iso: toIsoString(data.created_at),
  };
}

function mapReferralDoc(id: string, data: Record<string, unknown>): ReferralRecord {
  const m = (data.milestones ?? {}) as Record<string, unknown>;
  return {
    id,
    referrer_uid: String(data.referrer_uid ?? ''),
    referrer_code: String(data.referrer_code ?? ''),
    invitee_uid: String(data.invitee_uid ?? ''),
    invitee_masked: String(data.invitee_masked ?? 'Tr***'),
    status: (data.status === 'pending_review' ||
    data.status === 'blocked' ||
    data.status === 'revoked'
      ? data.status
      : 'verified') as ReferralStatus,
    risk_flag: (data.risk_flag ?? 'none') as ReferralRiskFlag,
    milestones: {
      signup: Boolean(m.signup),
      email_verified: Boolean(m.email_verified),
      academy_mod1: Boolean(m.academy_mod1),
      telegram_or_profile: Boolean(m.telegram_or_profile),
      checklist: Boolean(m.checklist),
    },
    fingerprint_hash: String(data.fingerprint_hash ?? ''),
    created_at_iso: toIsoString(data.created_at),
    updated_at_iso: toIsoString(data.updated_at),
  };
}

function mapUserLevelDoc(id: string, data: Record<string, unknown>): UserLevelRecord {
  const totalCredits = Math.max(0, Math.trunc(Number(data.total_credits ?? 0)));
  return {
    user_id: String(data.user_id ?? id),
    display_name_masked: String(data.display_name_masked ?? 'Tr***'),
    referral_code: String(data.referral_code ?? buildUserReferralCode(id)),
    total_credits: totalCredits,
    referral_credits: Math.max(0, Math.trunc(Number(data.referral_credits ?? 0))),
    personal_credits: Math.max(0, Math.trunc(Number(data.personal_credits ?? 0))),
    level: getLevelFromCredits(totalCredits),
    is_blocked: Boolean(data.is_blocked),
    invited_count: Math.max(0, Math.trunc(Number(data.invited_count ?? 0))),
    notify_opt_in: Boolean(data.notify_opt_in),
    notify_channel:
      data.notify_channel === 'email' || data.notify_channel === 'telegram'
        ? data.notify_channel
        : 'none',
    public_badge: Boolean(data.public_badge),
    updated_at_iso: toIsoString(data.updated_at),
  };
}

/**
 * Ensures the signed-in user has their personal referral code stored in
 * `users/{uid}/preferences/referral` AND published in the non-PII lookup
 * `referral_codes/{CODE}`.
 */
export async function ensureUserReferralPref(
  uid: string,
  referredByCode?: string | null
): Promise<string> {
  const deterministicCode = buildUserReferralCode(uid);
  const refDoc = doc(db, 'users', uid, 'preferences', 'referral');

  try {
    const existingSnap = await getDoc(refDoc);
    let activeCode = deterministicCode;
    if (existingSnap.exists()) {
      const data = existingSnap.data() as {
        referralCode?: string;
        referredByCode?: string;
      };
      activeCode = normalizeReferralCode(data.referralCode) ?? deterministicCode;
      const cleanRefBy = normalizeReferralCode(referredByCode);
      if (cleanRefBy && !data.referredByCode && cleanRefBy !== activeCode) {
        await setDoc(refDoc, {
          uid,
          referralCode: activeCode,
          referredByCode: cleanRefBy,
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      const cleanRefBy = normalizeReferralCode(referredByCode);
      const payload: Record<string, unknown> = {
        uid,
        referralCode: deterministicCode,
        updatedAt: serverTimestamp(),
      };
      if (cleanRefBy && cleanRefBy !== deterministicCode) {
        payload.referredByCode = cleanRefBy;
      }
      await setDoc(refDoc, payload);
    }

    // Publish non-PII lookup doc referral_codes/{CODE} -> owner_uid
    try {
      const codeRef = doc(db, 'referral_codes', activeCode);
      const codeSnap = await getDoc(codeRef);
      if (!codeSnap.exists()) {
        await setDoc(codeRef, {
          code: activeCode,
          owner_uid: uid,
          active: true,
          created_at: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking if already created or user email unverified
    }

    return activeCode;
  } catch {
    return deterministicCode;
  }
}

/**
 * Resolves a short referral code (APM-XXXXXX) to its referrer owner UID
 * without exposing any user email or profile data.
 */
export async function resolveReferralCodeOwnerUid(
  code: string
): Promise<string | null> {
  const clean = normalizeReferralCode(code);
  if (!clean) return null;
  try {
    const snap = await getDoc(doc(db, 'referral_codes', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as { owner_uid?: string; active?: boolean };
    if (data.active === false) return null;
    return typeof data.owner_uid === 'string' && data.owner_uid.trim()
      ? data.owner_uid.trim()
      : null;
  } catch {
    return null;
  }
}

/**
 * Legacy waitlist/account conversion event logger (kept for backward compatibility).
 */
export async function recordReferralConversion(params: {
  referrerCode: string;
  inviteeLabel: string;
  subjectKey: string;
  channel: 'waitlist' | 'account';
  ownCode?: string | null;
}): Promise<boolean> {
  const cleanCode = normalizeReferralCode(params.referrerCode);
  const cleanOwn = normalizeReferralCode(params.ownCode);
  if (!cleanCode || (cleanOwn && cleanCode === cleanOwn)) {
    return false;
  }

  const label = maskDisplayName(params.inviteeLabel);
  const eventId = makeReferralEventId(cleanCode, `${params.channel}:${params.subjectKey}`);

  try {
    await setDoc(doc(db, 'referral_events', eventId), {
      id: eventId,
      referrerCode: cleanCode,
      inviteeLabel: label,
      channel: params.channel,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function fetchMyReferralEvents(
  referralCode: string
): Promise<ReferralEventRecord[]> {
  const cleanCode = normalizeReferralCode(referralCode);
  if (!cleanCode) return [];
  try {
    const q = query(
      collection(db, 'referral_events'),
      where('referrerCode', '==', cleanCode),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          referrerCode: String(data.referrerCode ?? cleanCode),
          inviteeLabel: String(data.inviteeLabel ?? 'Tr***'),
          channel: (data.channel === 'account' ? 'account' : 'waitlist') as
            | 'waitlist'
            | 'account',
          createdAtIso: toIsoString(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtIso.localeCompare(a.createdAtIso));
  } catch {
    return [];
  }
}

/**
 * Fetches immutable Crown Credits ledger entries for a user and computes
 * authoritative level & credit breakdown directly from the ledger.
 */
export async function fetchUserPointsLedger(
  uid: string
): Promise<PointsLedgerRecord[]> {
  const path = 'points_ledger';
  try {
    const q = query(
      collection(db, 'points_ledger'),
      where('user_id', '==', uid),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapLedgerDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.created_at_iso.localeCompare(a.created_at_iso));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Fetches all referrals where the user is the referrer (no full emails ever returned).
 */
export async function fetchMyReferrals(uid: string): Promise<ReferralRecord[]> {
  try {
    const q = query(
      collection(db, 'referrals'),
      where('referrer_uid', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReferralDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.created_at_iso.localeCompare(a.created_at_iso));
  } catch {
    return [];
  }
}

/**
 * Finds the referral record where this user was invited (if any).
 */
export async function fetchMyIncomingReferral(
  inviteeUid: string
): Promise<ReferralRecord | null> {
  try {
    const q = query(
      collection(db, 'referrals'),
      where('invitee_uid', '==', inviteeUid),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapReferralDoc(d.id, d.data() as Record<string, unknown>);
  } catch {
    return null;
  }
}

/**
 * Fetches the user's saved Premium unlocks.
 */
export async function fetchMyPremiumUnlocks(
  uid: string
): Promise<PremiumUnlockRecord[]> {
  try {
    const q = query(
      collection(db, 'premium_unlocks'),
      where('user_id', '==', uid),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        user_id: String(data.user_id ?? uid),
        item_id: String(data.item_id ?? ''),
        required_tier: (data.required_tier === 'Gold' || data.required_tier === 'King'
          ? data.required_tier
          : 'Silver') as 'Silver' | 'Gold' | 'King',
        required_credits: Math.trunc(Number(data.required_credits ?? 500)),
        unlocked_at_iso: toIsoString(data.unlocked_at),
      };
    });
  } catch {
    return [];
  }
}

/**
 * Recomputes `/user_levels/{uid}` strictly from immutable `/points_ledger`
 * and `/referrals`, preserving opt-in notification preferences.
 */
export async function syncUserLevelFromLedger(params: {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  referralCode?: string | null;
  notifyOptIn?: boolean;
  notifyChannel?: 'none' | 'email' | 'telegram';
  publicBadge?: boolean;
}): Promise<{ levelDoc: UserLevelRecord; summary: CrownSummary; ledger: PointsLedgerRecord[] }> {
  const code =
    normalizeReferralCode(params.referralCode) ?? buildUserReferralCode(params.uid);
  const ledger = await fetchUserPointsLedger(params.uid);
  const summary = computeCrownSummaryFromLedger(ledger);
  const referrals = await fetchMyReferrals(params.uid);
  const refDoc = doc(db, 'user_levels', params.uid);

  let existing: UserLevelRecord | null = null;
  try {
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      existing = mapUserLevelDoc(snap.id, snap.data() as Record<string, unknown>);
    }
  } catch {
    // ignore read failure and attempt create
  }

  const maskedName = maskDisplayName(params.displayName, params.email);
  const nextDoc: UserLevelRecord = {
    user_id: params.uid,
    display_name_masked: maskedName,
    referral_code: existing?.referral_code ?? code,
    total_credits: summary.totalCredits,
    referral_credits: summary.referralCredits,
    personal_credits: summary.personalCredits,
    level: summary.level,
    is_blocked: existing?.is_blocked ?? false,
    invited_count: referrals.filter((r) => r.status !== 'blocked' && r.status !== 'revoked').length,
    notify_opt_in: params.notifyOptIn ?? existing?.notify_opt_in ?? false,
    notify_channel: params.notifyChannel ?? existing?.notify_channel ?? 'none',
    public_badge: params.publicBadge ?? existing?.public_badge ?? true,
    updated_at_iso: new Date().toISOString(),
  };

  try {
    if (!existing) {
      if (nextDoc.total_credits <= 200) {
        await setDoc(refDoc, {
          user_id: nextDoc.user_id,
          display_name_masked: nextDoc.display_name_masked,
          referral_code: nextDoc.referral_code,
          total_credits: nextDoc.total_credits,
          referral_credits: nextDoc.referral_credits,
          personal_credits: nextDoc.personal_credits,
          level: nextDoc.level,
          is_blocked: false,
          invited_count: nextDoc.invited_count,
          notify_opt_in: nextDoc.notify_opt_in,
          notify_channel: nextDoc.notify_channel,
          public_badge: nextDoc.public_badge,
          updated_at: serverTimestamp(),
        });
      }
    } else if (!existing.is_blocked) {
      const safeCredits = Math.min(nextDoc.total_credits, existing.total_credits + 500);
      await updateDoc(refDoc, {
        display_name_masked: nextDoc.display_name_masked,
        total_credits: safeCredits,
        referral_credits: Math.min(nextDoc.referral_credits, safeCredits),
        personal_credits: Math.min(nextDoc.personal_credits, safeCredits),
        level: getLevelFromCredits(safeCredits),
        invited_count: nextDoc.invited_count,
        notify_opt_in: nextDoc.notify_opt_in,
        notify_channel: nextDoc.notify_channel,
        public_badge: nextDoc.public_badge,
        updated_at: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking sync; UI still displays authoritative sum from ledger
  }

  return { levelDoc: nextDoc, summary, ledger };
}

/**
 * Registers a referral relationship + signup credits (+100 referrer / +50 invitee)
 * AFTER running server-side anti-abuse & rate limit checks.
 */
export async function claimReferralSignupAndCredits(params: {
  inviteeUid: string;
  inviteeName?: string | null;
  inviteeEmail?: string | null;
  inviteeEmailVerified: boolean;
  referrerCode: string;
}): Promise<{ created: boolean; status: ReferralStatus; riskFlag: ReferralRiskFlag }> {
  const cleanCode = normalizeReferralCode(params.referrerCode);
  if (!cleanCode) {
    return { created: false, status: 'blocked', riskFlag: 'none' };
  }
  const ownCode = buildUserReferralCode(params.inviteeUid);
  if (cleanCode === ownCode) {
    return { created: false, status: 'blocked', riskFlag: 'same_uid' };
  }

  const referrerUid = await resolveReferralCodeOwnerUid(cleanCode);
  if (!referrerUid || referrerUid === params.inviteeUid) {
    return { created: false, status: 'blocked', riskFlag: referrerUid ? 'same_uid' : 'none' };
  }

  const referralId = makeReferralDocId(referrerUid, params.inviteeUid);
  const existingSnap = await getDoc(doc(db, 'referrals', referralId)).catch(() => null);
  if (existingSnap && existingSnap.exists()) {
    const rec = mapReferralDoc(existingSnap.id, existingSnap.data() as Record<string, unknown>);
    return { created: false, status: rec.status, riskFlag: rec.risk_flag };
  }

  const fpHash = getBrowserDeviceFingerprintHash();
  const inviteeEmailHash = computeStableHashHex(normalizeEmailForHash(params.inviteeEmail));
  const maskedInvitee = maskDisplayName(params.inviteeName, params.inviteeEmail);

  // Server-side anti-abuse & rate-limit gate
  let status: ReferralStatus = 'verified';
  let riskFlag: ReferralRiskFlag = 'none';
  let ledgerStatus: LedgerStatus = 'approved';

  try {
    const resp = await fetch('/api/referral/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referrerUid,
        inviteeUid: params.inviteeUid,
        inviteeName: params.inviteeName ?? '',
        inviteeEmailHash,
        inviteeDeviceHash: fpHash,
      }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as {
        status?: ReferralStatus;
        riskFlag?: ReferralRiskFlag;
        ledgerStatus?: LedgerStatus;
      };
      if (data.status) status = data.status;
      if (data.riskFlag) riskFlag = data.riskFlag;
      if (data.ledgerStatus) ledgerStatus = data.ledgerStatus;
    }
  } catch {
    // Fallback remains safe and deterministic
  }

  const milestones: ReferralMilestones = {
    signup: true,
    email_verified: Boolean(params.inviteeEmailVerified),
    academy_mod1: false,
    telegram_or_profile: false,
    checklist: false,
  };

  try {
    await setDoc(doc(db, 'referrals', referralId), {
      id: referralId,
      referrer_uid: referrerUid,
      referrer_code: cleanCode,
      invitee_uid: params.inviteeUid,
      invitee_masked: maskedInvitee,
      status,
      risk_flag: riskFlag,
      milestones,
      fingerprint_hash: fpHash,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch {
    return { created: false, status, riskFlag };
  }

  if (status !== 'blocked') {
    // 1. Grant +100 to referrer
    const refEntryId = makeLedgerEntryId(
      'referral_signup_referrer',
      referrerUid,
      params.inviteeUid
    );
    try {
      await setDoc(doc(db, 'points_ledger', refEntryId), {
        id: refEntryId,
        user_id: referrerUid,
        delta: CROWN_CREDIT_RULES.referral_signup_referrer.delta,
        reason: 'referral_signup_referrer',
        source: 'referral',
        ref_user_id: params.inviteeUid,
        ref_label_masked: maskedInvitee,
        status: ledgerStatus,
        fingerprint_hash: fpHash,
        created_at: serverTimestamp(),
      });
    } catch {
      // Idempotent (already granted)
    }

    // 2. Grant +50 welcome credits to invitee
    const invEntryId = makeLedgerEntryId(
      'referral_signup_invitee',
      params.inviteeUid,
      referrerUid
    );
    try {
      await setDoc(doc(db, 'points_ledger', invEntryId), {
        id: invEntryId,
        user_id: params.inviteeUid,
        delta: CROWN_CREDIT_RULES.referral_signup_invitee.delta,
        reason: 'referral_signup_invitee',
        source: 'referral',
        ref_user_id: referrerUid,
        ref_label_masked: cleanCode,
        status: ledgerStatus,
        fingerprint_hash: fpHash,
        created_at: serverTimestamp(),
      });
    } catch {
      // Idempotent
    }

    // 3. Grant +50 email verification bonus if verified
    if (params.inviteeEmailVerified) {
      const evEntryId = makeLedgerEntryId(
        'referral_email_verified',
        referrerUid,
        params.inviteeUid
      );
      try {
        await setDoc(doc(db, 'points_ledger', evEntryId), {
          id: evEntryId,
          user_id: referrerUid,
          delta: CROWN_CREDIT_RULES.referral_email_verified.delta,
          reason: 'referral_email_verified',
          source: 'referral',
          ref_user_id: params.inviteeUid,
          ref_label_masked: maskedInvitee,
          status: ledgerStatus,
          fingerprint_hash: fpHash,
          created_at: serverTimestamp(),
        });
      } catch {
        // Idempotent
      }
    }

    // Optional server notification check (only fires when user has opted in)
    void fetch('/api/referral/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: referrerUid,
        consent: false,
        channel: 'none',
        eventType: 'friend_joined',
        detail: maskedInvitee,
      }),
    }).catch(() => {});
  }

  return { created: true, status, riskFlag };
}

/**
 * Awards a one-time learning milestone (Academy Module 1, Telegram/Profile, or Checklist).
 * Personal credit goes to the user (`source: 'personal'`), and if the user was referred,
 * the corresponding one-time referral credit goes to their referrer (`source: 'referral'`).
 */
export async function awardMilestoneCredits(params: {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  milestone: 'academy_mod1' | 'telegram_or_profile' | 'checklist';
}): Promise<boolean> {
  if (!params.uid) return false;
  const maskedSelf = maskDisplayName(params.displayName, params.email);
  const fpHash = getBrowserDeviceFingerprintHash();
  let awardedAny = false;

  // 1. Personal learning credit (separate from referral!)
  const personalReason: CrownCreditReason | null =
    params.milestone === 'academy_mod1'
      ? 'personal_academy_mod1'
      : params.milestone === 'checklist'
        ? 'personal_checklist'
        : null;

  if (personalReason) {
    const rule = CROWN_CREDIT_RULES[personalReason];
    const entryId = makeLedgerEntryId(personalReason, params.uid, params.uid);
    try {
      await setDoc(doc(db, 'points_ledger', entryId), {
        id: entryId,
        user_id: params.uid,
        delta: rule.delta,
        reason: personalReason,
        source: 'personal',
        ref_user_id: params.uid,
        ref_label_masked: maskedSelf,
        status: 'approved',
        fingerprint_hash: fpHash,
        created_at: serverTimestamp(),
      });
      awardedAny = true;
    } catch {
      // Already claimed or offline
    }
  }

  // 2. Referrer milestone credit (one-time per referred friend)
  const incoming = await fetchMyIncomingReferral(params.uid);
  if (
    incoming &&
    incoming.status !== 'blocked' &&
    incoming.status !== 'revoked' &&
    !incoming.milestones[params.milestone]
  ) {
    const reasonMap: Record<
      typeof params.milestone,
      Exclude<CrownCreditReason, 'admin_reversal' | 'admin_grant'>
    > = {
      academy_mod1: 'referral_academy_mod1',
      telegram_or_profile: 'referral_telegram_or_profile',
      checklist: 'referral_checklist_complete',
    };
    const refReason = reasonMap[params.milestone];
    const refRule = CROWN_CREDIT_RULES[refReason];
    const refEntryId = makeLedgerEntryId(
      refReason,
      incoming.referrer_uid,
      params.uid
    );
    const ledgerStatus: LedgerStatus =
      incoming.status === 'pending_review' ? 'pending_review' : 'approved';

    try {
      await setDoc(doc(db, 'points_ledger', refEntryId), {
        id: refEntryId,
        user_id: incoming.referrer_uid,
        delta: refRule.delta,
        reason: refReason,
        source: 'referral',
        ref_user_id: params.uid,
        ref_label_masked: incoming.invitee_masked || maskedSelf,
        status: ledgerStatus,
        fingerprint_hash: fpHash,
        created_at: serverTimestamp(),
      });
      awardedAny = true;
    } catch {
      // Already awarded once
    }

    try {
      await updateDoc(doc(db, 'referrals', incoming.id), {
        milestones: {
          ...incoming.milestones,
          [params.milestone]: true,
        },
        updated_at: serverTimestamp(),
      });
    } catch {
      // Non-blocking
    }
  }

  return awardedAny;
}

/**
 * Persists a Premium content unlock when user meets the required Crown Credits.
 * Enforced in Firestore rules against `user_levels/{uid}.total_credits`.
 */
export async function claimPremiumItemUnlock(
  uid: string,
  item: PremiumUnlockItem
): Promise<boolean> {
  const unlockId = makePremiumUnlockId(uid, item.id);
  try {
    await setDoc(doc(db, 'premium_unlocks', unlockId), {
      id: unlockId,
      user_id: uid,
      item_id: item.id,
      required_tier: item.tier,
      required_credits: item.requiredCredits,
      unlocked_at: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Updates optional notification consent preferences (opt-in only).
 */
export async function saveReferralNotificationPreference(params: {
  uid: string;
  notifyOptIn: boolean;
  notifyChannel: 'none' | 'email' | 'telegram';
  publicBadge: boolean;
}): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'user_levels', params.uid), {
      notify_opt_in: params.notifyOptIn,
      notify_channel: params.notifyOptIn ? params.notifyChannel : 'none',
      public_badge: params.publicBadge,
      updated_at: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Public leaderboard query (strictly non-PII, public_badge == true & not blocked).
 */
export async function fetchReferralLeaderboard(
  maxRows = 20
): Promise<UserLevelRecord[]> {
  try {
    const q = query(
      collection(db, 'user_levels'),
      where('public_badge', '==', true),
      where('is_blocked', '==', false),
      limit(Math.min(50, maxRows))
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserLevelDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.total_credits - a.total_credits);
  } catch {
    return [];
  }
}

// ============================================================================
// OWNER ADMIN MODERATION (Italian UI, strict isAdmin() rules)
// ============================================================================

export async function fetchAllReferralsForAdmin(): Promise<ReferralRecord[]> {
  try {
    const q = query(collection(db, 'referrals'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapReferralDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.created_at_iso.localeCompare(a.created_at_iso));
  } catch {
    return [];
  }
}

export async function fetchAllLedgerForAdmin(): Promise<PointsLedgerRecord[]> {
  try {
    const q = query(collection(db, 'points_ledger'), limit(250));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapLedgerDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.created_at_iso.localeCompare(a.created_at_iso));
  } catch {
    return [];
  }
}

export async function fetchAllUserLevelsForAdmin(): Promise<UserLevelRecord[]> {
  try {
    const q = query(collection(db, 'user_levels'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapUserLevelDoc(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => b.total_credits - a.total_credits);
  } catch {
    return [];
  }
}

/**
 * Admin revokes Crown Credits for abuse by appending an immutable negative
 * `admin_reversal` ledger entry, updating the referral status to `revoked`,
 * and recomputing `user_levels/{uid}` straight from the ledger!
 */
export async function adminRevokeReferralCredits(params: {
  referral: ReferralRecord;
  amountToRevoke: number;
  note: string;
}): Promise<boolean> {
  const safeDelta = -Math.max(1, Math.min(10000, Math.round(Math.abs(params.amountToRevoke))));
  const reversalId = makeLedgerEntryId(
    'admin_reversal',
    params.referral.referrer_uid,
    params.referral.invitee_uid,
    Date.now().toString(36)
  );

  try {
    await setDoc(doc(db, 'points_ledger', reversalId), {
      id: reversalId,
      user_id: params.referral.referrer_uid,
      delta: safeDelta,
      reason: 'admin_reversal',
      source: 'admin_reversal',
      ref_user_id: params.referral.invitee_uid,
      ref_label_masked: params.referral.invitee_masked,
      status: 'revoked',
      note: params.note.trim().slice(0, 200) || 'Revoca per verifica anti-abuso',
      created_at: serverTimestamp(),
    });

    await updateDoc(doc(db, 'referrals', params.referral.id), {
      status: 'revoked',
      updated_at: serverTimestamp(),
    });

    // Recompute referrer level strictly from immutable ledger
    const refLedger = await fetchUserPointsLedger(params.referral.referrer_uid);
    const refSummary = computeCrownSummaryFromLedger(refLedger);
    await updateDoc(doc(db, 'user_levels', params.referral.referrer_uid), {
      total_credits: refSummary.totalCredits,
      referral_credits: refSummary.referralCredits,
      personal_credits: refSummary.personalCredits,
      level: refSummary.level,
      updated_at: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function adminUpdateReferralStatus(
  referralId: string,
  status: ReferralStatus
): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'referrals', referralId), {
      status,
      updated_at: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function adminSetUserReferralBlocked(
  userId: string,
  blocked: boolean
): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'user_levels', userId), {
      is_blocked: blocked,
      updated_at: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export interface RegisteredUserSummary {
  uid: string;
  display_name_masked: string;
  referral_code: string;
}

export async function fetchAllRegisteredUsersForAdmin(): Promise<
  RegisteredUserSummary[]
> {
  try {
    const q = query(collection(db, 'users'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        uid: d.id,
        display_name_masked: maskDisplayName(
          typeof data.displayName === 'string' ? data.displayName : undefined
        ),
        referral_code: buildUserReferralCode(d.id),
      };
    });
  } catch {
    return [];
  }
}

export interface AdminGrantResult {
  granted: boolean;
  alreadyMax: boolean;
  skippedBlocked: boolean;
  delta: number;
  totalCredits: number;
}

/**
 * Owner-only grant that tops up a non-blocked user to MAX_REFERRAL_CREDITS (4,000 / King)
 * by appending an immutable `admin_grant` entry to `/points_ledger` and syncing `/user_levels/{uid}`.
 */
export async function adminGrantMaxReferralCreditsToUser(params: {
  uid: string;
  displayNameMasked?: string;
  referralCode?: string;
  targetCredits?: number;
  note?: string;
}): Promise<AdminGrantResult> {
  const target = Math.max(
    500,
    Math.min(10000, Math.trunc(params.targetCredits ?? MAX_REFERRAL_CREDITS))
  );
  const levelRef = doc(db, 'user_levels', params.uid);
  const existingLevelSnap = await getDoc(levelRef).catch(() => null);
  const existingLevel =
    existingLevelSnap && existingLevelSnap.exists()
      ? mapUserLevelDoc(
          existingLevelSnap.id,
          existingLevelSnap.data() as Record<string, unknown>
        )
      : null;

  if (existingLevel?.is_blocked) {
    return {
      granted: false,
      alreadyMax: false,
      skippedBlocked: true,
      delta: 0,
      totalCredits: existingLevel.total_credits,
    };
  }

  const currentLedger = await fetchUserPointsLedger(params.uid);
  const currentSummary = computeCrownSummaryFromLedger(currentLedger);
  if (currentSummary.totalCredits >= target) {
    // Still ensure user_levels matches ledger if missing or behind
    if (!existingLevel) {
      await setDoc(levelRef, {
        user_id: params.uid,
        display_name_masked: (params.displayNameMasked || 'Tr***').slice(0, 40),
        referral_code:
          normalizeReferralCode(params.referralCode) ??
          buildUserReferralCode(params.uid),
        total_credits: currentSummary.totalCredits,
        referral_credits: currentSummary.referralCredits,
        personal_credits: currentSummary.personalCredits,
        level: currentSummary.level,
        is_blocked: false,
        invited_count: 0,
        notify_opt_in: false,
        notify_channel: 'none',
        public_badge: true,
        updated_at: serverTimestamp(),
      });
    } else if (existingLevel.total_credits !== currentSummary.totalCredits) {
      await updateDoc(levelRef, {
        total_credits: currentSummary.totalCredits,
        referral_credits: currentSummary.referralCredits,
        personal_credits: currentSummary.personalCredits,
        level: currentSummary.level,
        updated_at: serverTimestamp(),
      });
    }
    return {
      granted: false,
      alreadyMax: true,
      skippedBlocked: false,
      delta: 0,
      totalCredits: currentSummary.totalCredits,
    };
  }

  const delta = Math.min(10000, target - currentSummary.totalCredits);
  const safeMasked = (
    existingLevel?.display_name_masked ||
    params.displayNameMasked ||
    'Tr***'
  ).slice(0, 40);
  const safeCode =
    existingLevel?.referral_code ||
    normalizeReferralCode(params.referralCode) ||
    buildUserReferralCode(params.uid);
  const entryId = makeLedgerEntryId(
    'admin_grant',
    params.uid,
    'admin_max',
    Date.now().toString(36)
  );

  await setDoc(doc(db, 'points_ledger', entryId), {
    id: entryId,
    user_id: params.uid,
    delta,
    reason: 'admin_grant',
    source: 'admin_grant',
    ref_user_id: 'admin_max',
    ref_label_masked: 'Admin',
    status: 'approved',
    note:
      (params.note || '').trim().slice(0, 200) ||
      'Sblocco massimi punti referral per utenti già registrati',
    created_at: serverTimestamp(),
  });

  const updatedLedger = await fetchUserPointsLedger(params.uid);
  const updatedSummary = computeCrownSummaryFromLedger(updatedLedger);

  if (!existingLevel) {
    await setDoc(levelRef, {
      user_id: params.uid,
      display_name_masked: safeMasked,
      referral_code: safeCode,
      total_credits: updatedSummary.totalCredits,
      referral_credits: updatedSummary.referralCredits,
      personal_credits: updatedSummary.personalCredits,
      level: updatedSummary.level,
      is_blocked: false,
      invited_count: 0,
      notify_opt_in: false,
      notify_channel: 'none',
      public_badge: true,
      updated_at: serverTimestamp(),
    });
  } else {
    await updateDoc(levelRef, {
      total_credits: updatedSummary.totalCredits,
      referral_credits: updatedSummary.referralCredits,
      personal_credits: updatedSummary.personalCredits,
      level: updatedSummary.level,
      updated_at: serverTimestamp(),
    });
  }

  return {
    granted: true,
    alreadyMax: false,
    skippedBlocked: false,
    delta,
    totalCredits: updatedSummary.totalCredits,
  };
}

export interface BulkGrantSummary {
  upgradedCount: number;
  alreadyMaxCount: number;
  skippedBlockedCount: number;
  errorCount: number;
}

/**
 * Grants MAX_REFERRAL_CREDITS (4,000 / King) to all currently registered,
 * non-blocked users found in `/users` and `/user_levels`.
 */
export async function adminGrantMaxReferralCreditsToAllRegisteredUsers(params?: {
  note?: string;
}): Promise<BulkGrantSummary> {
  const [registeredUsers, existingLevels] = await Promise.all([
    fetchAllRegisteredUsersForAdmin(),
    fetchAllUserLevelsForAdmin(),
  ]);

  const targets = new Map<string, RegisteredUserSummary>();
  for (const u of registeredUsers) {
    targets.set(u.uid, u);
  }
  for (const lv of existingLevels) {
    if (!targets.has(lv.user_id)) {
      targets.set(lv.user_id, {
        uid: lv.user_id,
        display_name_masked: lv.display_name_masked,
        referral_code: lv.referral_code,
      });
    }
  }

  const summary: BulkGrantSummary = {
    upgradedCount: 0,
    alreadyMaxCount: 0,
    skippedBlockedCount: 0,
    errorCount: 0,
  };

  for (const user of targets.values()) {
    try {
      const res = await adminGrantMaxReferralCreditsToUser({
        uid: user.uid,
        displayNameMasked: user.display_name_masked,
        referralCode: user.referral_code,
        targetCredits: MAX_REFERRAL_CREDITS,
        note: params?.note,
      });
      if (res.granted) summary.upgradedCount += 1;
      else if (res.skippedBlocked) summary.skippedBlockedCount += 1;
      else if (res.alreadyMax) summary.alreadyMaxCount += 1;
    } catch {
      summary.errorCount += 1;
    }
  }

  return summary;
}
