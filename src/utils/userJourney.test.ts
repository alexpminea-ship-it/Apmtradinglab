import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addJourneyStep,
  evaluateUserJourney,
  mergeJourneyRecords,
  sanitizeJourneyStepIds,
} from './userJourney';

test('evaluateUserJourney starts brand-new authenticated user at Step 1 (profile)', () => {
  const summary = evaluateUserJourney(
    {
      hasProfile: false,
      completedLessonsCount: 0,
      strategiesCount: 0,
      journalEntriesCount: 0,
      referralInvitedCount: 0,
      savedSteps: [],
    },
    'it'
  );

  assert.equal(summary.completedCount, 0);
  assert.equal(summary.totalCount, 5);
  assert.equal(summary.progressPct, 0);
  assert.equal(summary.phase, 'onboarding');
  assert.equal(summary.currentStep?.id, 'profile');
  assert.equal(summary.steps[0].status, 'current');
  assert.equal(summary.steps[1].status, 'upcoming');
});

test('evaluateUserJourney advances automatically through profile -> academy -> practice -> referral -> operate -> graduated', () => {
  // Step 1 done -> guides to Academy (Step 2)
  const s1 = evaluateUserJourney({
    hasProfile: true,
    completedLessonsCount: 0,
    strategiesCount: 0,
    journalEntriesCount: 0,
    referralInvitedCount: 0,
    savedSteps: [],
  });
  assert.equal(s1.completedCount, 1);
  assert.equal(s1.progressPct, 20);
  assert.equal(s1.currentStep?.id, 'academy');
  assert.equal(s1.phase, 'learning');

  // Step 2 done via real completed lesson -> guides to Practice (Step 3)
  const s2 = evaluateUserJourney({
    hasProfile: true,
    completedLessonsCount: 2,
    strategiesCount: 0,
    journalEntriesCount: 0,
    referralInvitedCount: 0,
    savedSteps: [],
  });
  assert.equal(s2.completedCount, 2);
  assert.equal(s2.progressPct, 40);
  assert.equal(s2.currentStep?.id, 'practice');
  assert.equal(s2.phase, 'practice');

  // Step 3 done via journal entry -> guides to Referral (Step 4)
  const s3 = evaluateUserJourney({
    hasProfile: true,
    completedLessonsCount: 2,
    strategiesCount: 0,
    journalEntriesCount: 1,
    referralInvitedCount: 0,
    savedSteps: [],
  });
  assert.equal(s3.completedCount, 3);
  assert.equal(s3.progressPct, 60);
  assert.equal(s3.currentStep?.id, 'referral');
  assert.equal(s3.phase, 'referral');

  // Step 4 done via saved referral share -> guides to Operate / Monetization (Step 5)
  const s4 = evaluateUserJourney({
    hasProfile: true,
    completedLessonsCount: 2,
    strategiesCount: 0,
    journalEntriesCount: 1,
    referralInvitedCount: 0,
    savedSteps: ['referral'],
  });
  assert.equal(s4.completedCount, 4);
  assert.equal(s4.progressPct, 80);
  assert.equal(s4.currentStep?.id, 'operate');
  assert.equal(s4.phase, 'monetization');

  // Step 5 done -> Graduated (100%)
  const s5 = evaluateUserJourney({
    hasProfile: true,
    completedLessonsCount: 2,
    strategiesCount: 1,
    journalEntriesCount: 1,
    referralInvitedCount: 2,
    savedSteps: ['referral', 'operate'],
  });
  assert.equal(s5.completedCount, 5);
  assert.equal(s5.progressPct, 100);
  assert.equal(s5.currentStep, null);
  assert.equal(s5.phase, 'graduated');
  assert.equal(s5.isAllCompleted, true);
});

test('sanitizeJourneyStepIds, addJourneyStep, and mergeJourneyRecords deduplicate and reject unknown IDs', () => {
  const cleaned = sanitizeJourneyStepIds(['academy', 'bogus', 'academy', 'referral', 123]);
  assert.deepEqual(cleaned, ['academy', 'referral']);

  const added = addJourneyStep({ completedSteps: ['profile'], dismissedBanner: false }, 'practice');
  assert.deepEqual(added.completedSteps, ['profile', 'practice']);

  const merged = mergeJourneyRecords(
    { completedSteps: ['profile', 'academy'], dismissedBanner: false },
    { completedSteps: ['academy', 'referral'], dismissedBanner: true }
  );
  assert.deepEqual(merged.completedSteps, ['profile', 'academy', 'referral']);
  assert.equal(merged.dismissedBanner, true);
});

test('all localized journey copy avoids deposit figures on the website', () => {
  for (const lang of ['it', 'en', 'es'] as const) {
    const summary = evaluateUserJourney(
      {
        hasProfile: false,
        completedLessonsCount: 0,
        strategiesCount: 0,
        journalEntriesCount: 0,
        referralInvitedCount: 0,
        savedSteps: [],
      },
      lang
    );
    const fullText = summary.steps
      .map((s) => `${s.phaseLabel} ${s.title} ${s.subtitle} ${s.benefitNote} ${s.ctaLabel}`)
      .join(' ');
    assert.equal(
      /300|500|100%\s*(sul\s*deposito|bonus|deposit)/i.test(fullText),
      false,
      `Deposit figure leaked in ${lang} copy`
    );
  }
});
