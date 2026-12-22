import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CROWN_CREDIT_RULES,
  FREE_FEATURES_EN,
  PREMIUM_CATALOG,
  REFERRAL_DISCLAIMER_EN,
  buildEmailShareHref,
  buildXShareHref,
  canUnlockPremiumItem,
  computeCrownSummaryFromLedger,
  computeStableHashHex,
  evaluateReferralRisk,
  getLevelFromCredits,
  hasForbiddenFinancialPromise,
  makeLedgerEntryId,
  makeReferralDocId,
  maskDisplayName,
  normalizeEmailForHash,
  type PointsLedgerRecord,
} from './crownCredits.ts';

function makeEntry(
  partial: Partial<PointsLedgerRecord> & Pick<PointsLedgerRecord, 'delta' | 'reason' | 'source'>
): PointsLedgerRecord {
  return {
    id: partial.id ?? makeLedgerEntryId(partial.reason, 'userA', partial.ref_user_id ?? 'userB'),
    user_id: partial.user_id ?? 'userA',
    delta: partial.delta,
    reason: partial.reason,
    source: partial.source,
    ref_user_id: partial.ref_user_id ?? 'userB',
    ref_label_masked: partial.ref_label_masked ?? 'Ma*** R.',
    status: partial.status ?? 'approved',
    created_at_iso: partial.created_at_iso ?? '2026-12-19T12:00:00.000Z',
  };
}

describe('APM Crown Credits & Referral Engine (Delivery Tests 1-7)', () => {
  it('Test 1: User A shares link, User B signs up -> A +100, B +50 in immutable ledger', () => {
    const ledgerA = [
      makeEntry({
        user_id: 'userA',
        ref_user_id: 'userB',
        delta: CROWN_CREDIT_RULES.referral_signup_referrer.delta,
        reason: 'referral_signup_referrer',
        source: 'referral',
      }),
    ];
    const ledgerB = [
      makeEntry({
        user_id: 'userB',
        ref_user_id: 'userA',
        delta: CROWN_CREDIT_RULES.referral_signup_invitee.delta,
        reason: 'referral_signup_invitee',
        source: 'referral',
      }),
    ];
    const summaryA = computeCrownSummaryFromLedger(ledgerA);
    const summaryB = computeCrownSummaryFromLedger(ledgerB);
    assert.equal(summaryA.totalCredits, 100);
    assert.equal(summaryA.referralCredits, 100);
    assert.equal(summaryA.level, 'Bronze');
    assert.equal(summaryB.totalCredits, 50);
    assert.equal(summaryB.level, 'Bronze');
    assert.notEqual(
      makeReferralDocId('userA', 'userB'),
      makeReferralDocId('userB', 'userA')
    );
  });

  it('Test 2: User B completes Academy Module 1 -> deterministic idempotent ID ensures A gets +200 once only', () => {
    const idFirst = makeLedgerEntryId('referral_academy_mod1', 'userA', 'userB');
    const idSecond = makeLedgerEntryId('referral_academy_mod1', 'userA', 'userB');
    assert.equal(idFirst, idSecond);

    // Simulate deduplication enforced by Firestore doc ID uniqueness
    const byId = new Map<string, PointsLedgerRecord>();
    byId.set(
      idFirst,
      makeEntry({
        id: idFirst,
        delta: CROWN_CREDIT_RULES.referral_academy_mod1.delta,
        reason: 'referral_academy_mod1',
        source: 'referral',
      })
    );
    // Attempting to write same milestone twice targets the exact same doc ID
    const summary = computeCrownSummaryFromLedger(Array.from(byId.values()));
    assert.equal(summary.totalCredits, 200);
  });

  it('Test 3: Self-referral (same UID, normalized Gmail alias, or same device fingerprint) is blocked or flagged for review', () => {
    const sameUid = evaluateReferralRisk({
      referrerUid: 'uid_abc',
      inviteeUid: 'uid_abc',
    });
    assert.equal(sameUid.status, 'blocked');
    assert.equal(sameUid.riskFlag, 'same_uid');
    assert.equal(sameUid.ledgerStatus, 'revoked');

    const h1 = computeStableHashHex(normalizeEmailForHash('Alex.Minea+test1@gmail.com'));
    const h2 = computeStableHashHex(normalizeEmailForHash('alexminea@gmail.com'));
    assert.equal(h1, h2);
    const sameEmail = evaluateReferralRisk({
      referrerUid: 'uid_a',
      inviteeUid: 'uid_b',
      referrerEmailHash: h1,
      inviteeEmailHash: h2,
    });
    assert.equal(sameEmail.status, 'blocked');
    assert.equal(sameEmail.riskFlag, 'same_email');

    const sameDevice = evaluateReferralRisk({
      referrerUid: 'uid_a',
      inviteeUid: 'uid_b',
      referrerDeviceHash: 'abcd1234abcd1234',
      inviteeDeviceHash: 'abcd1234abcd1234',
    });
    assert.equal(sameDevice.status, 'pending_review');
    assert.equal(sameDevice.riskFlag, 'same_device');
    assert.equal(sameDevice.ledgerStatus, 'pending_review');
  });

  it('Test 4: Level transitions at 500 / 1500 / 4000 and unlocks Silver / Gold / King content', () => {
    assert.equal(getLevelFromCredits(0), 'Bronze');
    assert.equal(getLevelFromCredits(499), 'Bronze');
    assert.equal(getLevelFromCredits(500), 'Silver');
    assert.equal(getLevelFromCredits(1499), 'Silver');
    assert.equal(getLevelFromCredits(1500), 'Gold');
    assert.equal(getLevelFromCredits(3999), 'Gold');
    assert.equal(getLevelFromCredits(4000), 'King');

    const silverItem = PREMIUM_CATALOG.find((i) => i.tier === 'Silver')!;
    const goldItem = PREMIUM_CATALOG.find((i) => i.tier === 'Gold')!;
    const kingItem = PREMIUM_CATALOG.find((i) => i.tier === 'King')!;
    assert.equal(canUnlockPremiumItem(499, silverItem), false);
    assert.equal(canUnlockPremiumItem(500, silverItem), true);
    assert.equal(canUnlockPremiumItem(1500, goldItem), true);
    assert.equal(canUnlockPremiumItem(4000, kingItem), true);
  });

  it('Test 5: Admin reversal logs negative immutable entry and downgrades level accurately', () => {
    const ledger: PointsLedgerRecord[] = [
      makeEntry({
        id: 'ld_1',
        delta: 100,
        reason: 'referral_signup_referrer',
        source: 'referral',
      }),
      makeEntry({
        id: 'ld_2',
        delta: 200,
        reason: 'referral_academy_mod1',
        source: 'referral',
      }),
      makeEntry({
        id: 'ld_3',
        delta: 200,
        reason: 'referral_academy_mod1',
        source: 'referral',
        ref_user_id: 'userC',
      }),
      makeEntry({
        id: 'ld_personal',
        delta: 100,
        reason: 'personal_academy_mod1',
        source: 'personal',
        ref_user_id: 'userA',
      }),
    ];
    const before = computeCrownSummaryFromLedger(ledger);
    assert.equal(before.totalCredits, 600);
    assert.equal(before.referralCredits, 500);
    assert.equal(before.personalCredits, 100);
    assert.equal(before.level, 'Silver');

    // Admin revokes abusive referral (+200) via immutable negative reversal
    const afterLedger: PointsLedgerRecord[] = [
      ...ledger,
      makeEntry({
        id: 'ld_rev_1',
        delta: -200,
        reason: 'admin_reversal',
        source: 'admin_reversal',
        ref_user_id: 'userC',
        ref_entry_id: 'ld_3',
      }),
    ];
    const after = computeCrownSummaryFromLedger(afterLedger);
    assert.equal(after.totalCredits, 400);
    assert.equal(after.referralCredits, 300);
    assert.equal(after.personalCredits, 100);
    assert.equal(after.level, 'Bronze');
    assert.equal(after.creditsToNextLevel, 100);
  });

  it('Test 6: Masks invitee names for privacy and generates valid X and Email share links', () => {
    assert.equal(maskDisplayName('Marco Rossi'), 'Ma*** R.');
    assert.equal(maskDisplayName('Elena'), 'El***');
    assert.equal(maskDisplayName('', 'alex.minea@gmail.com'), 'al***');
    assert.ok(!maskDisplayName('Marco Rossi', 'marco.rossi@example.com').includes('@'));
    assert.ok(buildXShareHref('https://apm-trading-lab.ai.studio/?ref=APM-123456').startsWith('https://x.com/intent/tweet?'));
    assert.ok(buildEmailShareHref('https://apm-trading-lab.ai.studio/?ref=APM-123456', 'APM-123456').startsWith('mailto:?'));
  });

  it('Test 7: Zero prohibited cash, deposit bonus, rebate, or profit promises in public copy', () => {
    for (const item of PREMIUM_CATALOG) {
      assert.equal(hasForbiddenFinancialPromise(item.titleEn), false, item.id);
      assert.equal(hasForbiddenFinancialPromise(item.descriptionEn), false, item.id);
      for (const h of item.highlightsEn) {
        assert.equal(hasForbiddenFinancialPromise(h), false, item.id);
      }
    }
    for (const f of FREE_FEATURES_EN) {
      assert.equal(hasForbiddenFinancialPromise(f.title), false);
      assert.equal(hasForbiddenFinancialPromise(f.detail), false);
    }
    assert.equal(hasForbiddenFinancialPromise(REFERRAL_DISCLAIMER_EN), false);
    assert.ok(REFERRAL_DISCLAIMER_EN.toLowerCase().includes('educational only'));
    assert.ok(REFERRAL_DISCLAIMER_EN.toLowerCase().includes('zero cash value'));
  });

  it('Test 8: Admin grant brings registered user to King rank (4,000 credits) and unlocks all tiers', () => {
    const ledger: PointsLedgerRecord[] = [
      makeEntry({
        id: 'ld_personal_1',
        delta: 100,
        reason: 'personal_academy_mod1',
        source: 'personal',
      }),
      makeEntry({
        id: 'ld_grant_max',
        delta: 3900,
        reason: 'admin_grant',
        source: 'admin_grant',
        ref_user_id: 'admin_max',
      }),
    ];
    const summary = computeCrownSummaryFromLedger(ledger);
    assert.equal(summary.totalCredits, 4000);
    assert.equal(summary.referralCredits, 3900);
    assert.equal(summary.personalCredits, 100);
    assert.equal(summary.level, 'King');
    assert.equal(summary.unlockedPremiumCount, PREMIUM_CATALOG.length);
  });
});
