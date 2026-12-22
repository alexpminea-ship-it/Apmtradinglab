import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialGuestIncentiveState,
  recordGuestMilestone,
  shouldShowSmartSignupDock,
  snoozeGuestDock,
} from './signupIncentive.ts';
import { getPuPrimeAffiliateDisclosure } from './affiliateDisclosure.ts';

describe('milestone-gated Google signup prompt', () => {
  it('never shows on arrival, after timer, or from browsing sections alone', () => {
    let state = createInitialGuestIncentiveState(1_000);
    state = {
      ...state,
      visitedSections: ['dashboard', 'academy', 'bot_preview'],
      selectedGoal: 'learn',
      interactionCount: 15,
    };
    assert.equal(shouldShowSmartSignupDock(state, 'dashboard', 999_999), false);
    assert.equal(shouldShowSmartSignupDock(state, 'academy', 999_999), false);
  });

  it('shows only after completing a milestone and stays dismissed until next distinct milestone', () => {
    const s0 = createInitialGuestIncentiveState(1_000);
    const { nextState: s1, isNew, creditsAwarded } = recordGuestMilestone(s0, 'chart_setup_done');
    assert.equal(isNew, true);
    assert.ok(creditsAwarded > 0);
    assert.equal(shouldShowSmartSignupDock(s1, 'dashboard'), true);

    // Repeating same milestone does not double-award credits
    const dup = recordGuestMilestone(s1, 'chart_setup_done');
    assert.equal(dup.isNew, false);
    assert.equal(dup.creditsAwarded, 0);

    // Skipping with X keeps prompt hidden across pages
    const snoozed = snoozeGuestDock(s1, 2_000);
    assert.equal(shouldShowSmartSignupDock(snoozed, 'academy', 999_999), false);
    assert.equal(shouldShowSmartSignupDock(snoozed, 'bot_preview', 999_999), false);

    // Next distinct milestone cleanly re-enables prompt
    const { nextState: s2 } = recordGuestMilestone(snoozed, 'market_quiz_done');
    assert.equal(shouldShowSmartSignupDock(s2, 'dashboard'), true);
    assert.equal(s2.guestCrownCredits, s1.guestCrownCredits + 20);
  });

  it('verifies PU Prime disclosure cites St. Vincent reg. 271 LLC 2020 and not Saint Lucia', () => {
    for (const lang of ['en', 'it', 'es'] as const) {
      const copy = getPuPrimeAffiliateDisclosure(lang);
      const joined = `${copy.shortLine} ${copy.paragraphs.join(' ')}`;
      assert.match(joined, /271 LLC 2020/);
      assert.doesNotMatch(joined, /2023-00231|Saint Lucia|Santa Lucía/i);
      assert.match(copy.shortLine, /271 LLC 2020/);
      assert.match(copy.shortLine, /CFD/i);
    }
  });
});
