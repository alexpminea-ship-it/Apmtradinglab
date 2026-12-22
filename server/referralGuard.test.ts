import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SIGNUPS_PER_IP_PER_HOUR,
  createRateBucketStore,
  evaluateOptInNotification,
  evaluateServerReferralCheck,
  hashIpForRateLimit,
} from './referralGuard.ts';

describe('server referralGuard anti-abuse & rate limits', () => {
  it('approves clean referral signup and masks invitee display name', () => {
    const store = createRateBucketStore();
    const res = evaluateServerReferralCheck(store, {
      ipHash: hashIpForRateLimit('203.0.113.10'),
      referrerUid: 'user_a',
      inviteeUid: 'user_b',
      inviteeName: 'Marco Rossi',
      referrerEmailHash: '1111aaaa1111aaaa',
      inviteeEmailHash: '2222bbbb2222bbbb',
      referrerDeviceHash: 'aaaa1111aaaa1111',
      inviteeDeviceHash: 'bbbb2222bbbb2222',
    });
    assert.equal(res.allowed, true);
    assert.equal(res.status, 'verified');
    assert.equal(res.riskFlag, 'none');
    assert.equal(res.ledgerStatus, 'approved');
    assert.equal(res.inviteeMasked, 'Ma*** R.');
  });

  it('blocks self-referral and flags IP rate limit bursts as pending_review', () => {
    const store = createRateBucketStore();
    const selfRes = evaluateServerReferralCheck(store, {
      ipHash: 'ip_self',
      referrerUid: 'same_user',
      inviteeUid: 'same_user',
    });
    assert.equal(selfRes.allowed, false);
    assert.equal(selfRes.status, 'blocked');
    assert.equal(selfRes.riskFlag, 'same_uid');

    const ipHash = 'ip_burst';
    let lastRes = selfRes;
    for (let i = 0; i <= MAX_SIGNUPS_PER_IP_PER_HOUR; i += 1) {
      lastRes = evaluateServerReferralCheck(store, {
        ipHash,
        referrerUid: `ref_${i}`,
        inviteeUid: `inv_${i}`,
      });
    }
    assert.equal(lastRes.rateLimited, true);
    assert.equal(lastRes.status, 'pending_review');
    assert.equal(lastRes.riskFlag, 'ip_rate');
  });

  it('blocks notifications without explicit user opt-in consent', () => {
    const store = createRateBucketStore();
    const noConsent = evaluateOptInNotification(store, {
      userId: 'user_a',
      consent: false,
      channel: 'email',
      eventType: 'friend_joined',
    });
    assert.equal(noConsent.queued, false);
    assert.equal(noConsent.reason, 'no_consent');

    const withConsent = evaluateOptInNotification(store, {
      userId: 'user_a',
      consent: true,
      channel: 'telegram',
      eventType: 'rank_unlocked',
    });
    assert.equal(withConsent.queued, true);
    assert.equal(withConsent.channel, 'telegram');
  });
});
