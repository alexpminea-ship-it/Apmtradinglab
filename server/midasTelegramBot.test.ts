import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMidasApprovedInviteMessage,
  buildMidasBotDeepLink,
  buildMidasOwnerReviewMessage,
  buildMidasWelcomeKeyboard,
  buildMidasWelcomeMessage,
  isBlockedMidasSignalTarget,
  isMidasTriggerCommand,
  listSortedRequests,
  looksLikeMidasProofText,
  MIDAS_INSTAGRAM_URL,
  MIDAS_TIKTOK_URL,
  MIDAS_X_URL,
  MIDAS_YOUTUBE_URL,
  normalizeOwnerChatId,
  OFFICIAL_PU_PRIME_URL,
  submitProofForReview,
  transitionRequestStatus,
  upsertAwaitingProof,
  type MidasJoinRequest,
} from './midasTelegramBot.ts';

describe('midasTelegramBot pure helpers', () => {
  it('builds safe deep links to start the Telegram onboarding flow', () => {
    assert.equal(buildMidasBotDeepLink('@MyMidasBot'), 'https://t.me/MyMidasBot?start=midas');
    assert.equal(buildMidasBotDeepLink('APMTradingLabBot'), 'https://t.me/APMTradingLabBot?start=midas');
    assert.equal(buildMidasBotDeepLink(''), 'https://t.me/APMTradingLabBot?start=midas');
  });

  it('builds welcome message containing €300 recommended, €500 100% bonus, and no leaked private invite URL', () => {
    const msg = buildMidasWelcomeMessage('Luca <Pro>');
    assert.match(msg, /MIDAS MARKET/);
    assert.match(msg, /IL VALORE DELLA STRATEGIA/);
    assert.match(msg, /Luca &lt;Pro&gt;/);
    assert.match(msg, /PU Prime/);
    assert.match(msg, /€300 consigliato/);
    assert.match(msg, /€500/);
    assert.match(msg, /100%/);
    assert.doesNotMatch(msg, /gHbG0a1hBI05NDU0/);
  });

  it('includes private invite link only in the approved invite message', () => {
    const invite = 'https://t.me/+gHbG0a1hBI05NDU0';
    const approved = buildMidasApprovedInviteMessage(invite);
    assert.match(approved, /Accesso approvato/);
    assert.match(approved, /https:\/\/t\.me\/\+gHbG0a1hBI05NDU0/);
    assert.equal(
      OFFICIAL_PU_PRIME_URL,
      'https://www.puprime.partners/forex-trading-account/?affid=MTQ3MTI3NA=='
    );
  });

  it('detects trigger commands and proof text cleanly', () => {
    assert.equal(isMidasTriggerCommand('/start'), true);
    assert.equal(isMidasTriggerCommand('/start midas'), true);
    assert.equal(isMidasTriggerCommand('/sala'), true);
    assert.equal(isMidasTriggerCommand('ciao'), false);

    assert.equal(looksLikeMidasProofText('Ho depositato 500 euro su PU Prime'), true);
    assert.equal(looksLikeMidasProofText('email mario@test.it'), true);
    assert.equal(looksLikeMidasProofText('/start'), false);
    assert.equal(looksLikeMidasProofText('ciao come va'), false);
  });

  it('validates numeric owner chat IDs strictly', () => {
    assert.equal(normalizeOwnerChatId('123456789'), '123456789');
    assert.equal(normalizeOwnerChatId('-1001234567890'), '-1001234567890');
    assert.equal(normalizeOwnerChatId('@apmtradinglab'), '');
    assert.equal(normalizeOwnerChatId('abc'), '');
  });

  it('transitions join requests cleanly from awaiting_proof -> pending_review -> approved/rejected', () => {
    const store = new Map<string, MidasJoinRequest>();
    const awaiting = upsertAwaitingProof(
      store,
      { chatId: '111222', username: 'marco_fx', firstName: 'Marco' },
      '2026-12-20T10:00:00.000Z'
    );
    assert.equal(awaiting.status, 'awaiting_proof');

    const pending = submitProofForReview(
      store,
      { chatId: '111222', username: 'marco_fx', firstName: 'Marco' },
      'Depositati 500 EUR su PU Prime',
      true,
      '2026-12-20T10:05:00.000Z'
    );
    assert.equal(pending.status, 'pending_review');
    assert.equal(pending.hasPhoto, true);
    const ownerMsg = buildMidasOwnerReviewMessage(pending);
    assert.match(ownerMsg, /marco_fx/);
    assert.match(ownerMsg, /111222/);
    assert.match(ownerMsg, /Depositati 500 EUR/);

    const approved = transitionRequestStatus(
      store,
      '111222',
      'approved',
      '2026-12-20T10:10:00.000Z'
    );
    assert.equal(approved?.status, 'approved');

    // Once approved, pressing confirm again does not regress back to awaiting_proof
    const stillApproved = upsertAwaitingProof(
      store,
      { chatId: '111222', username: 'marco_fx' },
      '2026-12-20T10:11:00.000Z'
    );
    assert.equal(stillApproved.status, 'approved');

    upsertAwaitingProof(
      store,
      { chatId: '333444', firstName: 'Elena' },
      '2026-12-20T10:20:00.000Z'
    );
    const rejected = transitionRequestStatus(
      store,
      '333444',
      'rejected',
      '2026-12-20T10:25:00.000Z'
    );
    assert.equal(rejected?.status, 'rejected');

    const sorted = listSortedRequests(store);
    assert.equal(sorted.length, 2);
    assert.equal(sorted[0].chatId, '333444');
    assert.equal(sorted[1].chatId, '111222');
  });

  it('strictly blocks automated bot signal broadcasts from targeting the MIDAS MARKET room', () => {
    assert.equal(isBlockedMidasSignalTarget('https://t.me/+gHbG0a1hBI05NDU0'), true);
    assert.equal(isBlockedMidasSignalTarget('gHbG0a1hBI05NDU0'), true);
    assert.equal(isBlockedMidasSignalTarget('@midasmarket'), true);
    assert.equal(isBlockedMidasSignalTarget('https://t.me/midas_market'), true);
    assert.equal(isBlockedMidasSignalTarget('@apmtradinglab'), false);
    assert.equal(isBlockedMidasSignalTarget(''), false);
  });

  it('includes PU Prime and all 4 @apmtradinglab social links in the welcome keyboard', () => {
    const kb = buildMidasWelcomeKeyboard();
    const urls = kb.inline_keyboard
      .flat()
      .map((btn) => ('url' in btn ? btn.url : ''))
      .filter(Boolean);
    assert.equal(urls.includes(OFFICIAL_PU_PRIME_URL), true);
    assert.equal(urls.includes(MIDAS_INSTAGRAM_URL), true);
    assert.equal(urls.includes(MIDAS_TIKTOK_URL), true);
    assert.equal(urls.includes(MIDAS_X_URL), true);
    assert.equal(urls.includes(MIDAS_YOUTUBE_URL), true);
    assert.equal(urls.some((u) => /safetradeit/i.test(u)), false);
  });
});
