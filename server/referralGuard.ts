import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';
import {
  evaluateReferralRisk,
  maskDisplayName,
  type LedgerStatus,
  type ReferralRiskFlag,
  type ReferralStatus,
} from '../src/utils/crownCredits.ts';

const PROCESS_SALT = crypto.randomBytes(16).toString('hex');

const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;

export const MAX_SIGNUPS_PER_IP_PER_HOUR = 5;
export const MAX_SIGNUPS_PER_DEVICE_PER_DAY = 2;
export const MAX_REFERRALS_PER_REFERRER_PER_HOUR = 4;
export const MAX_INVITE_CHECKS_PER_IP_PER_MIN = 30;
export const MAX_NOTIFICATIONS_PER_USER_PER_HOUR = 5;

export interface RateBucketStore {
  ipSignups: Map<string, number[]>;
  deviceSignups: Map<string, number[]>;
  referrerSignups: Map<string, number[]>;
  ipChecks: Map<string, number[]>;
  userNotifications: Map<string, number[]>;
}

export function createRateBucketStore(): RateBucketStore {
  return {
    ipSignups: new Map(),
    deviceSignups: new Map(),
    referrerSignups: new Map(),
    ipChecks: new Map(),
    userNotifications: new Map(),
  };
}

function pruneAndCount(
  map: Map<string, number[]>,
  key: string,
  windowMs: number,
  nowMs: number,
  record: boolean
): number {
  const existing = map.get(key) ?? [];
  const fresh = existing.filter((ts) => nowMs - ts < windowMs);
  if (record) fresh.push(nowMs);
  if (fresh.length > 0) {
    map.set(key, fresh);
  } else {
    map.delete(key);
  }
  return fresh.length;
}

export function hashIpForRateLimit(ip: string): string {
  const clean = String(ip || 'unknown').split(',')[0].trim();
  return crypto
    .createHash('sha256')
    .update(`${PROCESS_SALT}:${clean}`)
    .digest('hex')
    .slice(0, 20);
}

function sanitizeUid(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
}

function sanitizeHash(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-f0-9_]/g, '')
    .slice(0, 64);
}

export interface ReferralCheckResult {
  allowed: boolean;
  rateLimited: boolean;
  status: ReferralStatus;
  riskFlag: ReferralRiskFlag;
  ledgerStatus: LedgerStatus;
  messageEn: string;
  messageIt: string;
  inviteeMasked: string;
}

export function evaluateServerReferralCheck(
  store: RateBucketStore,
  input: {
    ipHash: string;
    referrerUid: string;
    inviteeUid: string;
    inviteeName?: string;
    referrerEmailHash?: string;
    inviteeEmailHash?: string;
    referrerDeviceHash?: string;
    inviteeDeviceHash?: string;
    recordAttempt?: boolean;
  },
  nowMs = Date.now()
): ReferralCheckResult {
  const record = input.recordAttempt !== false;
  const inviteeMasked = maskDisplayName(input.inviteeName);

  const checkRate = pruneAndCount(
    store.ipChecks,
    input.ipHash,
    60 * 1000,
    nowMs,
    true
  );
  if (checkRate > MAX_INVITE_CHECKS_PER_IP_PER_MIN) {
    return {
      allowed: false,
      rateLimited: true,
      status: 'pending_review',
      riskFlag: 'ip_rate',
      ledgerStatus: 'pending_review',
      messageEn: 'Too many requests. Please wait a moment before trying again.',
      messageIt: 'Troppe richieste ravvicinate. Attendi qualche secondo e riprova.',
      inviteeMasked,
    };
  }

  const ipCount = pruneAndCount(
    store.ipSignups,
    input.ipHash,
    ONE_HOUR_MS,
    nowMs,
    record
  );
  const deviceCount = input.inviteeDeviceHash
    ? pruneAndCount(
        store.deviceSignups,
        input.inviteeDeviceHash,
        ONE_DAY_MS,
        nowMs,
        record
      )
    : 0;
  const referrerCount = input.referrerUid
    ? pruneAndCount(
        store.referrerSignups,
        input.referrerUid,
        ONE_HOUR_MS,
        nowMs,
        record
      )
    : 0;

  const ipRateExceeded = ipCount > MAX_SIGNUPS_PER_IP_PER_HOUR;
  const velocityExceeded = referrerCount > MAX_REFERRALS_PER_REFERRER_PER_HOUR;
  const repeatedDevice = deviceCount > MAX_SIGNUPS_PER_DEVICE_PER_DAY;

  const evaluated = evaluateReferralRisk({
    referrerUid: input.referrerUid,
    inviteeUid: input.inviteeUid,
    referrerEmailHash: input.referrerEmailHash,
    inviteeEmailHash: input.inviteeEmailHash,
    referrerDeviceHash: repeatedDevice
      ? input.inviteeDeviceHash
      : input.referrerDeviceHash,
    inviteeDeviceHash: input.inviteeDeviceHash,
    ipRateExceeded,
    velocityExceeded,
  });

  return {
    allowed: evaluated.status !== 'blocked',
    rateLimited: ipRateExceeded || repeatedDevice,
    status: evaluated.status,
    riskFlag: evaluated.riskFlag,
    ledgerStatus: evaluated.ledgerStatus,
    messageEn: evaluated.messageEn,
    messageIt: evaluated.messageIt,
    inviteeMasked,
  };
}

export interface NotificationDispatchResult {
  queued: boolean;
  reason: 'sent' | 'no_consent' | 'rate_limited' | 'invalid_channel';
  channel: 'none' | 'email' | 'telegram';
  messageEn: string;
}

export function evaluateOptInNotification(
  store: RateBucketStore,
  input: {
    userId: string;
    consent: boolean;
    channel: unknown;
    eventType: 'friend_joined' | 'rank_unlocked';
    detail?: string;
  },
  nowMs = Date.now()
): NotificationDispatchResult {
  if (!input.consent) {
    return {
      queued: false,
      reason: 'no_consent',
      channel: 'none',
      messageEn: 'Notification skipped because user opt-in consent is off.',
    };
  }
  const channel =
    input.channel === 'email' || input.channel === 'telegram'
      ? input.channel
      : 'none';
  if (channel === 'none') {
    return {
      queued: false,
      reason: 'invalid_channel',
      channel: 'none',
      messageEn: 'No active notification channel selected.',
    };
  }
  const count = pruneAndCount(
    store.userNotifications,
    input.userId,
    ONE_HOUR_MS,
    nowMs,
    true
  );
  if (count > MAX_NOTIFICATIONS_PER_USER_PER_HOUR) {
    return {
      queued: false,
      reason: 'rate_limited',
      channel,
      messageEn: 'Notification rate limit reached for this hour.',
    };
  }
  return {
    queued: true,
    reason: 'sent',
    channel,
    messageEn:
      input.eventType === 'rank_unlocked'
        ? `Opt-in ${channel} rank update queued.`
        : `Opt-in ${channel} referral update queued.`,
  };
}

const defaultStore = createRateBucketStore();

export function registerReferralGuardRoutes(app: Express): void {
  app.post('/api/referral/check', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const referrerUid = sanitizeUid(body.referrerUid);
    const inviteeUid = sanitizeUid(body.inviteeUid);

    if (!referrerUid || !inviteeUid) {
      res.status(400).json({ error: 'Missing referrerUid or inviteeUid' });
      return;
    }

    const rawIp = String(
      req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown'
    );
    const result = evaluateServerReferralCheck(defaultStore, {
      ipHash: hashIpForRateLimit(rawIp),
      referrerUid,
      inviteeUid,
      inviteeName: typeof body.inviteeName === 'string' ? body.inviteeName.slice(0, 60) : '',
      referrerEmailHash: sanitizeHash(body.referrerEmailHash),
      inviteeEmailHash: sanitizeHash(body.inviteeEmailHash),
      referrerDeviceHash: sanitizeHash(body.referrerDeviceHash),
      inviteeDeviceHash: sanitizeHash(body.inviteeDeviceHash),
      recordAttempt: body.recordAttempt !== false,
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json(result);
  });

  app.post('/api/referral/notify', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const userId = sanitizeUid(body.userId);
    if (!userId) {
      res.status(400).json({ error: 'Missing userId' });
      return;
    }
    const eventType =
      body.eventType === 'rank_unlocked' ? 'rank_unlocked' : 'friend_joined';
    const result = evaluateOptInNotification(defaultStore, {
      userId,
      consent: body.consent === true,
      channel: body.channel,
      eventType,
      detail: typeof body.detail === 'string' ? body.detail.slice(0, 80) : '',
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json(result);
  });
}
