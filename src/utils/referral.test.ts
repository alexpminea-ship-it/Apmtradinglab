import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildReferralShareUrl,
  buildTelegramShareHref,
  buildUserReferralCode,
  buildWhatsAppShareHref,
  makeReferralEventId,
  normalizeReferralCode,
  resolveActiveReferralCode,
} from './referral';

test('buildUserReferralCode is deterministic and matches Firestore rule format', () => {
  const codeA1 = buildUserReferralCode('uid_owner_alex_123');
  const codeA2 = buildUserReferralCode('uid_owner_alex_123');
  const codeB = buildUserReferralCode('uid_friend_paolo_456');

  assert.equal(codeA1, codeA2);
  assert.notEqual(codeA1, codeB);
  assert.match(codeA1, /^APM-[A-Z0-9]{6}$/);
  assert.match(codeB, /^APM-[A-Z0-9]{6}$/);
});

test('normalizeReferralCode validates format and rejects invalid payloads', () => {
  assert.equal(normalizeReferralCode('  apm-abc123 '), 'APM-ABC123');
  assert.equal(normalizeReferralCode('abc'), null);
  assert.equal(normalizeReferralCode('bad code!@#'), null);
  assert.equal(normalizeReferralCode(null), null);
});

test('share URLs and event IDs encode referral links cleanly', () => {
  const url = buildReferralShareUrl('https://apm-trading-lab.ai.studio/', 'APM-9XK4P2');
  assert.equal(url, 'https://apm-trading-lab.ai.studio/?ref=APM-9XK4P2');

  const wa = buildWhatsAppShareHref(url, 'it');
  const tg = buildTelegramShareHref(url, 'it');
  assert.ok(wa.startsWith('https://wa.me/?text='));
  assert.ok(tg.startsWith('https://t.me/share/url?url='));

  const id1 = makeReferralEventId('APM-9XK4P2', 'waitlist:mario@example.com');
  const id2 = makeReferralEventId('APM-9XK4P2', 'waitlist:MARIO@example.com');
  assert.equal(id1, id2);
  assert.match(id1, /^[a-zA-Z0-9_-]{4,80}$/);
});

test('resolveActiveReferralCode supports signed-in users, waitlist tickets, and public guests', () => {
  const fromUid = resolveActiveReferralCode({
    userUid: 'uid_regular_user_77',
    waitlistCode: 'APM-WAIT01',
  });
  assert.equal(fromUid, buildUserReferralCode('uid_regular_user_77'));

  const fromWaitlist = resolveActiveReferralCode({
    userUid: null,
    waitlistCode: 'apm-wait01',
  });
  assert.equal(fromWaitlist, 'APM-WAIT01');

  const fromGuest = resolveActiveReferralCode({});
  assert.match(fromGuest, /^APM-[A-Z0-9]{6}$/);
});
